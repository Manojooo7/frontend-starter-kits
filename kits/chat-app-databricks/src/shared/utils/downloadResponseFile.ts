function getFilename(contentDisposition: string | undefined, fallbackFilename: string) {
  const encodedFilename = contentDisposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const filename = contentDisposition?.match(/filename="?([^";]+)"?/i)?.[1];
  const value = encodedFilename ? decodeURIComponent(encodedFilename) : filename;

  return value?.replace(/[\\/:*?"<>|]/g, '_') || fallbackFilename;
}

export function downloadResponseFile(
  response: { data: Blob; headers?: Record<string, unknown> },
  fallbackFilename = 'download',
) {
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  const disposition = response.headers?.['content-disposition'];

  link.href = url;
  link.download = getFilename(
    typeof disposition === 'string' ? disposition : undefined,
    fallbackFilename,
  );
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
