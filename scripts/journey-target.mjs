const domain='https://brillaprep.org';
const pages='https://brilla-study-platform.pages.dev';

export async function checkBoth(check,report){
  const failures=[];
  for(const origin of [domain,pages]){
    try {
      await check(origin);
    } catch(error) {
      failures.push(error);
      report(origin,error?.status===403 && error.mitigation==='challenge'?'Cloudflare challenge; unverified':'Checks failed');
      continue;
    }
    report(origin);
  }
  if(failures.length)throw new AggregateError(failures,'Both production hosts must pass independently');
}

export async function runMonitor(check){
  try {
    await check(domain);
  } catch(error) {
    if(error?.status!==403 || error.mitigation!=='challenge')throw error;
    if (!process.env.NODE_TEST_CONTEXT) console.warn('::warning::Cloudflare challenged the browser. Custom domain unverified; checking the production Pages hostname.');
    await check(pages);
    return pages;
  }
  return domain;
}
