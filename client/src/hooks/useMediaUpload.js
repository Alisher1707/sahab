import { useMutation } from '@tanstack/react-query';

import { mediaService } from '@/services/media.service';

export const useMediaUpload = () => useMutation({ mutationFn: mediaService.upload });
