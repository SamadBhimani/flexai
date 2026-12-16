/** Shared validation for dropped files and the native file picker. */
export function footageError(files) {
  if (files.length !== 1) return "Choose one video at a time.";
  const file = files[0];
  if (
    !/\.(mp4|mov)$/i.test(file.name) &&
    !["video/mp4", "video/quicktime"].includes(file.type)
  )
    return "Choose an MP4 or MOV video.";
  if (!file.size) return "This file is empty. Choose another video.";
  if (file.size > 150 * 1024 * 1024) return "Choose a video under 150 MB.";
  return "";
}
