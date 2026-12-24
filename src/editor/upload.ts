import { DEFAULT_PHOTOS } from '../data';
import { t } from '../i18n';
import type { HomeAssistant } from '../types';

// Pictures uploaded from the tablet go into Home Assistant's media folder, as
// its own Media panel uploads do: kept private, listed under Media, and
// removed there too. A photo from a phone's camera is shrunk first, so the
// tablet doesn't load twelve megapixels for one tile.

/** Where an upload goes when no media folder is open: media/luxframe. */
export const UPLOADS = `${DEFAULT_PHOTOS}/luxframe`;
/** A picture's longest side after shrinking: enough for a wallpaper. */
const LONGEST = 1920;
/** An icon's: enough for the largest icon on a sharp screen. */
export const ICON_SIDE = 256;
/** Over this, a picture small enough already is still made smaller. */
const HEAVY = 1.5 * 1024 * 1024;
/** The most Home Assistant takes in one upload. */
const MAX_BYTES = 20 * 1024 * 1024;

/** Whether this person can upload: Home Assistant lets administrators alone. */
export function canUpload(hass: HomeAssistant | undefined): boolean {
  return !!hass?.fetchWithAuth && !!hass.user?.is_admin;
}

/** A folder in Home Assistant's own media folders, which take uploads. */
export function takesUploads(folder: string | undefined): folder is string {
  return !!folder?.startsWith('media-source://media_source/');
}

/** A file name Home Assistant takes: letters, digits, - and _, and the extension. */
function safeName(name: string, extension?: string): string {
  const dot = name.lastIndexOf('.');
  const base =
    (dot > 0 ? name.slice(0, dot) : name)
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\w-]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'picture';
  const ext = extension ?? (dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '');
  return ext ? `${base}.${ext}` : base;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((done) => canvas.toBlob(done, type, quality));
}

/** Whether any pixel lets the background through, as a cut-out's do. */
function seeThrough(canvas: HTMLCanvasElement): boolean {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

/**
 * The picture made smaller when it's larger than a tablet needs: at most
 * 1920px along its longest side, as WebP where the browser can write it,
 * else JPEG, or PNG for a cut-out. Drawings and moving GIFs are left as they
 * are, and so is anything the browser can't open.
 */
export async function shrink(file: File, longest = LONGEST): Promise<File> {
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return file;
  }
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= HEAVY) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let blob = await toBlob(canvas, 'image/webp', 0.85);
  if (blob?.type !== 'image/webp') {
    blob = seeThrough(canvas) ? await toBlob(canvas, 'image/png') : await toBlob(canvas, 'image/jpeg', 0.85);
  }
  // Keep the file as it came when that's no larger.
  if (!blob || (scale === 1 && blob.size >= file.size)) return file;
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  return new File([blob], safeName(file.name, ext), { type: blob.type });
}

/** `name`, or name-2, name-3… when the folder has one by that name already. */
async function freeName(hass: HomeAssistant, folder: string, name: string): Promise<string> {
  let taken = new Set<string>();
  try {
    const found = await hass.callWS!<{ children?: Array<{ media_content_id: string }> }>({
      type: 'media_source/browse_media',
      media_content_id: folder,
    });
    taken = new Set((found.children ?? []).map((c) => c.media_content_id.slice(c.media_content_id.lastIndexOf('/') + 1)));
  } catch {
    // Not there yet: Home Assistant makes the folder with the first upload.
  }
  if (!taken.has(name)) return name;
  const dot = name.lastIndexOf('.');
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}${ext}`)) return `${base}-${n}${ext}`;
}

/**
 * Uploads a picture into a media folder, by default media/luxframe, and
 * gives its media address, as **Choose from media…** writes one. A picture
 * larger than `longest` along its longest side is made smaller first.
 * Throws with a sentence to show when it can't.
 */
export async function uploadPicture(hass: HomeAssistant, file: File, folder: string = UPLOADS, longest = LONGEST): Promise<string> {
  if (!hass.fetchWithAuth || !hass.callWS) throw new Error(t('Pictures can only be uploaded inside Home Assistant.'));
  if (!file.type.startsWith('image/')) throw new Error(t('That isn’t a picture.'));
  const ready = await shrink(file, longest);
  if (ready.size > MAX_BYTES) throw new Error(t('It’s too large: Home Assistant takes pictures up to 20 MB.'));
  const name = await freeName(hass, folder, safeName(ready.name));
  const form = new FormData();
  form.append('media_content_id', folder);
  form.append('file', ready, name);
  let response: Response;
  try {
    response = await hass.fetchWithAuth('/api/media_source/local_source/upload', { method: 'POST', body: form });
  } catch {
    throw new Error(t('It couldn’t reach Home Assistant.'));
  }
  if (response.status === 401 || response.status === 403) throw new Error(t('Only an administrator can upload pictures.'));
  if (response.status === 413) throw new Error(t('It’s too large: Home Assistant takes pictures up to 20 MB.'));
  if (!response.ok) throw new Error(t('Home Assistant didn’t take it (error {status}).', { status: response.status }));
  const { media_content_id: id } = (await response.json()) as { media_content_id?: string };
  if (!id) throw new Error(t('Home Assistant didn’t say where it put it.'));
  return id;
}
