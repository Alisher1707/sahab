import { Router } from 'express';
import { z } from 'zod';

import { requireAuth } from '#src/middleware/auth.js';
import { loadStudents } from '#src/modules/students/students.repo.js';
import { matchesSearch, studentAccessors } from '#src/modules/students/accessors.js';
import { applyTree, facetCounts, isRuleEmpty, parseTree } from '#src/utils/filterTree.js';
import { badRequest } from '#src/utils/httpError.js';
import { branchParam } from '#src/utils/request.js';

import { loadGroups } from '#src/modules/groups/groups.repo.js';

import { groupAccessors, groupsSchema, matchesGroupSearch } from './groupsSchema.js';
import { leadAccessors, leadsSchema, loadPipelineLeads } from './leadsSchema.js';
import { studentsSchema } from './studentsSchema.js';

/** Modul → sxema, qatorlar va maydon qiymatlari. Keyingi bo'limlar shu yerga qo'shiladi. */
const MODULES = {
  students: {
    schema: studentsSchema,
    accessors: studentAccessors,
    rows: (orgId, { branch, search }) =>
      loadStudents(orgId, { branchId: branch, archived: false }).then((rows) =>
        rows.filter((s) => matchesSearch(s, search)),
      ),
  },
  groups: {
    schema: groupsSchema,
    accessors: groupAccessors,
    rows: (orgId, { branch, search }) =>
      loadGroups(orgId, { branchId: branch }).then((rows) =>
        rows.filter((g) => matchesGroupSearch(g, search)),
      ),
  },
  leads: {
    schema: leadsSchema,
    accessors: leadAccessors,
    rows: (orgId, { pipeline, search }) => loadPipelineLeads(orgId, { pipeline, search }),
  },
};

const uuidOrNull = (value) =>
  /^[0-9a-f-]{36}$/i.test(String(value ?? '')) ? String(value) : undefined;

const moduleOf = (name) => {
  const config = MODULES[name];
  if (!config) throw badRequest();
  return config;
};

export const filtersRouter = Router();
filtersRouter.use(requireAuth);

/** GET /management/filters/schema/?module=students */
filtersRouter.get('/schema/', async (req, res) => {
  const config = moduleOf(req.query.module);
  res.json({
    data: await config.schema(req.user.organizationId, req.lang, {
      pipeline: uuidOrNull(req.query.pipeline),
    }),
  });
});

const facetsBody = z.object({
  module: z.string(),
  raw: z.string().optional().default(''),
  params: z
    .object({
      branch: z.string().optional(),
      search: z.string().optional(),
      pipeline: z.string().optional(),
    })
    .default({}),
});

/** POST /management/filters/facets/ — tanlov maydonlari bo'yicha sonlar + "Nega shuncha?" */
filtersRouter.post('/facets/', async (req, res) => {
  const body = facetsBody.parse(req.body);
  const config = moduleOf(body.module);
  const tree = parseTree(body.raw);
  const rows = await config.rows(req.user.organizationId, {
    branch: branchParam(body.params.branch),
    search: body.params.search,
    pipeline: uuidOrNull(body.params.pipeline),
  });
  const schema = await config.schema(req.user.organizationId, req.lang, {
    pipeline: uuidOrNull(body.params.pipeline),
  });
  const keys = schema.sections
    .flatMap((section) => section.fields)
    .filter((field) => field.type === 'choice' || field.type === 'relation')
    .map((field) => field.key);
  const rules = tree.rules.filter((rule) => !isRuleEmpty(rule));
  res.json({
    data: {
      counts: facetCounts(rows, tree, config.accessors, keys),
      total: applyTree(rows, tree, config.accessors).length,
      base: rows.length,
      steps: rules.map((_, index) => ({
        index,
        count: applyTree(rows, { ...tree, rules: rules.slice(0, index + 1) }, config.accessors)
          .length,
      })),
    },
  });
});
