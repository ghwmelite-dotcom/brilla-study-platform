import {useEffect} from 'react'
import {useLocation} from 'react-router-dom'
import {origin, pageFor, searchPages, structured} from '../../shared/searchPages'

const pages=searchPages(import.meta.env.VITE_P101_GUIDES==='true')

export function SearchHead(){
  const {pathname}=useLocation()
  useEffect(()=>{
    const page=pageFor(pathname,pages)
    const title=page?.title??'Brilla Prep'
    document.title=title
    const head=document.head
    const canonical=head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    const data=head.querySelector<HTMLScriptElement>('#brilla-schema')
    const robots=head.querySelector<HTMLMetaElement>('meta[name="robots"]')
    const live=location.hostname==='brillaprep.org'||location.hostname==='www.brillaprep.org'
    if(robots)robots.content=page&&live?'index,follow,max-image-preview:large':'noindex,follow'
    if(page){
      const link=canonical??document.createElement('link')
      link.rel='canonical'
      link.href=origin+page.path
      if(!canonical)head.append(link)
      const ld=data??document.createElement('script')
      ld.type='application/ld+json'
      ld.id='brilla-schema'
      ld.textContent=JSON.stringify(structured(page))
      if(!data)head.append(ld)
    }else{
      canonical?.remove()
      data?.remove()
    }
    for(const meta of head.querySelectorAll<HTMLMetaElement>('meta[name],meta[property]')){
      const key=meta.name||meta.getAttribute('property')||''
      if(['title','og:title','twitter:title'].includes(key))meta.content=title
      if(['description','og:description','twitter:description'].includes(key))meta.content=page?.description??''
      if(['og:url','twitter:url'].includes(key))meta.content=page?origin+page.path:''
    }
  },[pathname])
  return null
}
