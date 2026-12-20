import { createSupabaseAdmin, BUCKET_DESIGNS } from "@/lib/supabase";

export interface DesignUploadSlot {
  path: string;
  signedUrl: string;
  publicUrl: string;
}

/**
 * Issues one-off signed upload URLs for a customer image in the designs bucket:
 * "uploads/<uuid>.<ext>" for the print file and, when asked, "uploads/<uuid>-display.<ext>"
 * for the canvas copy. The browser uploads straight to storage with them; the bucket's
 * own file size limit caps what it accepts. The bucket is public, so the canvas and the
 * production export load the files by their public URL.
 */
export async function createDesignUploadUrls(
  printExt: string,
  displayExt: string | null
): Promise<{ print: DesignUploadSlot; display: DesignUploadSlot | null }> {
  const supabase = createSupabaseAdmin();
  const id = crypto.randomUUID();

  const slot = async (path: string): Promise<DesignUploadSlot> => {
    const { data, error } = await supabase.storage
      .from(BUCKET_DESIGNS)
      .createSignedUploadUrl(path);
    if (error) throw error;
    const { data: url } = supabase.storage.from(BUCKET_DESIGNS).getPublicUrl(data.path);
    return { path: data.path, signedUrl: data.signedUrl, publicUrl: url.publicUrl };
  };

  const [print, display] = await Promise.all([
    slot(`uploads/${id}.${printExt}`),
    displayExt ? slot(`uploads/${id}-display.${displayExt}`) : Promise.resolve(null),
  ]);
  return { print, display };
}
