/**
 * Marketing namunaviy ma'lumotlari: lid manbalari, Meta reklama kabineti (demo) va kampaniyalar,
 * kunlik ko'rsatkichlar, havola va QR (bosishlar bilan), qo'lda xarajat va oxirgi 45 kundagi lidlar.
 * Sanalar bugungi kunga nisbatan — hisobotlar doim "jonli" ko'rinadi.
 */
import { todayIso } from '#src/utils/request.js';

const daysAgo = (n) => todayIso(new Date(Date.now() - n * 86400000));
const at = (n, hour = 11) => `${daysAgo(n)}T${String(hour).padStart(2, '0')}:15:00+05:00`;

/** Deterministik "tasodif" — seed har safar bir xil natija beradi */
function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/** [nom, kanal, rang] */
const SOURCES = [
  ['Instagram', 'instagram_organic', '#d62976'],
  ['Telegram', 'telegram_organic', '#229ed9'],
  ['Facebook reklama', 'facebook_ads', '#1877f2'],
  ['Instagram reklama', 'instagram_ads', '#962fbf'],
  ['Sayt', 'website', '#0f766e'],
  ['Tavsiya', 'referral', '#16a34a'],
  ['Banner / QR', 'link', '#f59e0b'],
  ["Qo'ng'iroq", 'call', '#0068ff'],
  ["O'zi kelgan", 'walk_in', '#64748b'],
];

/** Manba nomlari: kanal → shu kanal lidi tushadigan manba */
const STANDARDS = [
  ['facebook', 'facebook_ads'],
  ['telegram', 'telegram_organic'],
  ['website', 'website'],
  ['telephony', 'call'],
];

/** [nom, maqsad, holat, kunlik byudjet ($), boshlanganiga necha kun, e'lonlar] */
const CAMPAIGNS = [
  [
    'Frontend — dekabr qabul',
    'leads',
    'ACTIVE',
    12,
    26,
    [
      ['Video: 3 oyda birinchi sayt', 'Frontend kursi: 3 oyda birinchi saytingizni yarating!'],
      ['Karusel: bitiruvchilar ishi', "Bitiruvchilarimiz loyihalari — siz ham o'rganing."],
    ],
  ],
  [
    'Python Backend — lead ads',
    'leads',
    'ACTIVE',
    8,
    18,
    [['Anketa: bepul sinov darsi', "Python bo'yicha bepul sinov darsiga yoziling."]],
  ],
  [
    'Kompyuter savodxonligi — taniqlik',
    'awareness',
    'PAUSED',
    5,
    40,
    [['Rasm: ota-onalar uchun', 'Farzandingiz kompyuterni mustaqil ishlatsin.']],
  ],
];

const FIRST = [
  'Aziz',
  'Dilnoza',
  'Jasur',
  'Malika',
  'Sardor',
  'Nodira',
  'Bekzod',
  'Gulnora',
  'Otabek',
  'Zuhra',
  'Shohrux',
  'Madina',
  'Ulugbek',
  'Kamola',
  'Javohir',
  'Sevara',
];
const LAST = [
  'Karimov',
  'Rahimov',
  'Toshmatov',
  'Yusupov',
  'Aliyev',
  'Ergashev',
  'Nazarov',
  'Qodirov',
];
/** Lid tarixi, vazifa, izoh va teglar — doska va lid sahifasi bo'sh ko'rinmasin */
async function seedLeadActivity(client, { leadId, lead, admin, i, tagRows }) {
  await client.query(
    'INSERT INTO lead_events (lead_id, kind, data, user_id, created_at) VALUES ($1, $2, $3, $4, $5)',
    [leadId, 'created', JSON.stringify({ channel: lead.channel }), admin, lead.created_at],
  );
  if (lead.status && lead.status !== 'open') return;
  if (i % 3 === 0) {
    // Ertaga, bugun yoki o'tib ketgan vazifa
    const due = new Date();
    due.setDate(due.getDate() + ((i % 9) / 3 - 1));
    due.setHours(11 + (i % 6), 0, 0, 0);
    await client.query(
      'INSERT INTO lead_tasks (lead_id, text, due_at, responsible_id, created_by) VALUES ($1, $2, $3, $4, $4)',
      [leadId, i % 2 ? "Qayta qo'ng'iroq qilish" : 'Sinov darsiga taklif qilish', due, admin],
    );
  }
  if (i % 4 === 0) {
    await client.query(
      'INSERT INTO lead_notes (lead_id, text, author_id, created_at) VALUES ($1, $2, $3, $4)',
      [
        leadId,
        i % 8
          ? 'Kechqurun 18:00 dan keyin qo‘ng‘iroq qilishni so‘radi'
          : 'Narx bo‘yicha o‘ylab ko‘radi',
        admin,
        lead.created_at,
      ],
    );
  }
  if (i % 5 === 0 && tagRows.length) {
    await client.query('INSERT INTO lead_tag_links (lead_id, tag_id) VALUES ($1, $2)', [
      leadId,
      tagRows[i % tagRows.length].id,
    ]);
  }
}

const LOST_REASONS = [
  'Narx qimmat',
  'Vaqti to‘g‘ri kelmadi',
  'Boshqa markazni tanladi',
  'Javob bermadi',
];
const DISTRICTS = ['Chilonzor', 'Yunusobod', 'Sergeli', 'Mirzo Ulugbek', 'Yakkasaroy', 'Olmazor'];

/** [kanal, ulushi] — lidlar shu taqsimotda yaratiladi */
const CHANNEL_MIX = [
  ['facebook_ads', 20],
  ['instagram_ads', 26],
  ['instagram_organic', 10],
  ['telegram_organic', 7],
  ['telegram_ads', 5],
  ['website', 5],
  ['referral', 5],
  ['link', 6],
  ['call', 4],
  ['walk_in', 3],
];

const LINKS = [
  ['Chilonzor metro banneri', 'banner', 'Chilonzor', 'url', 'https://itlive.uz/kurslar', 46],
  ['Maktablar uchun flayer', 'flyer', '45-maktab', 'instagram', '@itliveacademy', 31],
  ['YouTube kanal tavsifi', 'youtube', '', 'url', 'https://itlive.uz', 18],
  ['Vizitka — qabul bo‘limi', 'business_card', '', 'telegram_bot', '', 9],
];

export async function seedMarketing(client, { org, admin, insert, courses, students }) {
  const rand = random(20261208);
  const sources = {};
  for (const [i, [name, channel, color]] of SOURCES.entries()) {
    sources[channel] = await insert(client, 'lead_sources', {
      organization_id: org,
      name,
      channel,
      color,
      sort: i + 1,
    });
  }
  for (const [provider, channel] of STANDARDS) {
    await client.query(
      'INSERT INTO lead_source_standards (organization_id, provider, source_id) VALUES ($1, $2, $3)',
      [org, provider, sources[channel]],
    );
  }
  // Voronka bosqichlari: 0 — yangi, 1 — bog'lanildi, 2 — sinov, 3 — to'lov
  // Asosiy varonka bosqichlari (4 — "Yo'qotildi")
  const { rows: stageRows } = await client.query(
    `SELECT s.id, s.pipeline_id FROM lead_stages s JOIN pipelines p ON p.id = s.pipeline_id
      WHERE s.organization_id = $1 AND p.sort = 0 ORDER BY s.sort`,
    [org],
  );
  const mainPipeline = stageRows[0]?.pipeline_id ?? null;
  const { rows: branchRows } = await client.query(
    'SELECT id FROM branches WHERE organization_id = $1 ORDER BY sort, name',
    [org],
  );
  const { rows: tagRows } = await client.query(
    'SELECT id FROM sales_tags WHERE organization_id = $1 ORDER BY name',
    [org],
  );
  const stageAt = (index) =>
    (stageRows[Math.min(index, stageRows.length - 1)] ?? stageRows[0])?.id ?? null;

  // Meta (demo): kabinet, kampaniyalar, e'lonlar va kunlik ko'rsatkichlar
  await insert(client, 'marketing_connections', {
    organization_id: org,
    provider: 'meta',
    external_id: 'demo-page',
    name: 'IT Live Academy',
    username: 'itliveacademy',
    data: JSON.stringify({
      demo: true,
      user_name: 'IT Live Academy',
      pages: [{ id: 'demo-page', name: 'IT Live Academy', instagram: 'itliveacademy' }],
    }),
    connected_by: admin,
    connected_at: at(60),
  });
  const account = await insert(client, 'ad_accounts', {
    organization_id: org,
    external_id: 'act_1029384756',
    name: 'IT Live Academy Ads',
    currency: 'USD',
    timezone: 'Asia/Tashkent',
    account_status: 1,
    is_active: true,
    last_synced_at: at(0, 9),
  });
  const campaignAds = [];
  for (const [ci, [name, objective, status, budget, started, ads]] of CAMPAIGNS.entries()) {
    const campaign = await insert(client, 'ad_campaigns', {
      organization_id: org,
      ad_account_id: account,
      external_id: `2385${ci}9021${ci}`,
      name,
      objective,
      status,
      daily_budget: budget,
      started_at: at(started, 10),
      stopped_at: status === 'PAUSED' ? at(started - 20, 18) : null,
    });
    const adIds = [];
    for (const [ai, [adName, body]] of ads.entries()) {
      const ad = await insert(client, 'ads', {
        campaign_id: campaign,
        external_id: `2385${ci}9021${ci}0${ai}`,
        name: adName,
        status,
        body,
        title: name,
      });
      adIds.push(ad);
      const lastDay = status === 'PAUSED' ? started - 20 : 0;
      for (let day = started; day >= lastDay; day -= 1) {
        const share = 1 / ads.length;
        const spend = Math.round(budget * share * (0.8 + rand() * 0.35) * 100) / 100;
        const impressions = Math.round(spend * (380 + rand() * 120));
        await insert(client, 'ad_insights', {
          campaign_id: campaign,
          ad_id: ad,
          date: daysAgo(day),
          spend,
          impressions,
          reach: Math.round(impressions * 0.72),
          clicks: Math.round(impressions * (0.011 + rand() * 0.008)),
          leads_meta: objective === 'leads' ? Math.round(rand() * 2) : 0,
        });
      }
    }
    campaignAds.push({ campaign, ads: adIds, status, started });
  }

  // Havola va QR + bosishlar
  const links = [];
  for (const [i, [name, placement, note, kind, target, clicks]] of LINKS.entries()) {
    const link = await insert(client, 'tracked_links', {
      organization_id: org,
      code: `itl${i + 1}demo`,
      name,
      placement,
      placement_note: note,
      target_kind: kind,
      target_url: target,
      source_id: sources.link,
      campaign_id: i === 0 ? campaignAds[0].campaign : null,
      created_by: admin,
      created_at: at(35 - i * 3, 12),
    });
    links.push(link);
    for (let c = 0; c < clicks; c += 1) {
      await client.query(
        'INSERT INTO link_clicks (link_id, visitor, created_at) VALUES ($1, $2, $3)',
        [link, `seed-${i}-${c}`, at(Math.floor(rand() * 30), 8 + Math.floor(rand() * 12))],
      );
    }
  }

  // Qo'lda kiritilgan xarajat (so'm)
  await insert(client, 'manual_spend', {
    organization_id: org,
    channel: 'telegram_ads',
    date_from: daysAgo(20),
    date_to: daysAgo(18),
    amount: 1500000,
    note: '@toshkent_it kanali, 3 kunlik post',
    created_by: admin,
  });
  await insert(client, 'manual_spend', {
    organization_id: org,
    channel: 'link',
    date_from: daysAgo(28),
    date_to: daysAgo(1),
    amount: 800000,
    note: 'Chilonzor metro banneri — oylik ijara',
    link_id: links[0],
    created_by: admin,
  });

  // Lidlar: oxirgi 45 kun, kanallar taqsimoti bo'yicha
  const pool = CHANNEL_MIX.flatMap(([channel, weight]) => Array(weight).fill(channel));
  for (let i = 0; i < 130; i += 1) {
    const channel = pool[Math.floor(rand() * pool.length)];
    const day = Math.floor(rand() * 45);
    const first = FIRST[(i * 7) % FIRST.length];
    const lead = {
      organization_id: org,
      full_name: `${LAST[(i + Math.floor(i / FIRST.length)) % LAST.length]}${first.endsWith('a') ? 'a' : ''} ${first}`,
      phone_number: `+99890${String(1200000 + i * 7919).slice(0, 7)}`,
      stage_id: stageAt(day > 2 ? 1 : 0),
      pipeline_id: mainPipeline,
      branch_id: branchRows.length ? branchRows[i % branchRows.length].id : null,
      responsible_id: admin,
      budget: courses[i % courses.length].price,
      moved_at: at(Math.max(0, day - 1), 12),
      course_id: courses[i % courses.length].id,
      source_id:
        sources[channel] ?? sources[channel.replace('_ads', '_organic')] ?? sources.website ?? null,
      channel,
      attribution_kind: 'manual',
      region: 'Toshkent shahri',
      city: DISTRICTS[i % DISTRICTS.length],
      created_by: admin,
      created_at: at(day, 9 + (i % 10)),
    };
    if (channel === 'facebook_ads' || channel === 'instagram_ads') {
      const running = campaignAds.filter(
        (c) => day <= c.started && (c.status === 'ACTIVE' || day >= c.started - 20),
      );
      if (!running.length) continue;
      const target = running[i % running.length];
      lead.campaign_id = target.campaign;
      lead.ad_id = target.ads[Math.floor(rand() * target.ads.length)];
      lead.attribution_kind = 'meta';
      lead.attribution_confidence = 100;
    } else if (channel === 'link') {
      lead.link_id = links[i % 3];
      lead.attribution_kind = 'link';
      lead.attribution_confidence = 100;
    } else if (channel === 'referral' && students.length) {
      lead.referrer_student_id = students[i % students.length];
      lead.attribution_kind = 'referral';
    }
    const roll = rand();
    if (roll < 0.42 && day > 1) {
      lead.trial_at = at(Math.max(0, day - 2), 15);
      lead.stage_id = stageAt(2);
    }
    if (roll < 0.2 && day > 3) {
      lead.paid_at = at(Math.max(0, day - 4), 16);
      lead.paid_amount = courses[i % courses.length].price;
      lead.status = 'won';
      lead.stage_id = stageAt(3);
    } else if (roll > 0.9) {
      lead.status = 'lost';
      lead.lost_reason = LOST_REASONS[i % LOST_REASONS.length];
      lead.stage_id = stageAt(4);
    }
    const leadId = await insert(client, 'leads', lead);
    await seedLeadActivity(client, { leadId, lead, admin, i, tagRows });
  }

  // Lid manbalari: namuna sayt formasi (ariza "Yangi lid" ustuniga tushadi)
  await client.query(
    `INSERT INTO web_forms (organization_id, token, name, pipeline_id, stage_id, source_id, responsible_id, fields, appearance, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $7)`,
    [
      org,
      'demo-form-itlive',
      'Bosh sahifa — ariza',
      mainPipeline,
      stageAt(0),
      sources.website ?? null,
      admin,
      JSON.stringify([
        {
          key: 'name',
          label: 'Ismingiz',
          type: 'text',
          required: true,
          options: [],
          target: 'full_name',
        },
        {
          key: 'phone',
          label: 'Telefon',
          type: 'phone',
          required: true,
          options: [],
          target: 'phone_number',
        },
        {
          key: 'course',
          label: 'Qaysi kurs',
          type: 'select',
          required: false,
          options: ['Frontend', 'Python', 'Kompyuter savodxonligi'],
          target: null,
        },
      ]),
      JSON.stringify({
        title: 'Bepul sinov darsiga yoziling',
        subtitle: "Ma'lumot qoldiring — 15 daqiqada qo'ng'iroq qilamiz",
        button_text: 'Yozilish',
        success_text: "Rahmat! Tez orada bog'lanamiz.",
        color: '#0068ff',
      }),
    ],
  );

  // Hisobotlar: valyuta kursi (reklama xarajati so'mga), oylik lid rejasi va tayyor qoidalar
  await client.query(
    'INSERT INTO marketing_settings (organization_id, settings, updated_by) VALUES ($1, $2, $3)',
    [org, JSON.stringify({ currency_rates: { USD: 12650 }, monthly_lead_plan: 80 }), admin],
  );
  await insert(client, 'marketing_rules', {
    organization_id: org,
    kind: 'weekly_summary',
    name: 'Haftalik xulosa',
    params: JSON.stringify({}),
    cooldown_hours: 168,
    is_active: false,
    is_preset: true,
    created_by: admin,
  });
  await insert(client, 'marketing_rules', {
    organization_id: org,
    kind: 'cpl_up',
    name: 'Lid narxi oshdi',
    params: JSON.stringify({ days: 7, percent: 30, threshold: 0, campaign: null }),
    cooldown_hours: 24,
    created_by: admin,
  });
}
