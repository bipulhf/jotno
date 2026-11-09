/** Object keys are opaque; DB references are authoritative (03 §6). */
export const fileKey = (
  familyId: string,
  recordId: string,
  fileId: string,
  variant: 'original' | 'preview' | 'thumb',
  ext: string,
) => `f/${familyId}/${recordId}/${fileId}/${variant}.${ext}`

export const extFor = (mime: string) =>
  mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
