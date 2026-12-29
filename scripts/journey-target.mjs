export async function runMonitor(check){
  const domain='https://brillaprep.org';
  try {
    await check(domain);
  } catch(error) {
    if(error?.status!==403 || error.mitigation!=='challenge')throw error;
    const pages='https://brilla-study-platform.pages.dev';
    if (!process.env.NODE_TEST_CONTEXT) console.warn('::warning::Cloudflare challenged the browser. Custom domain unverified; checking the production Pages hostname.');
    await check(pages);
    return pages;
  }
  return domain;
}
