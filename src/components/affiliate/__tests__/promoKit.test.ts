import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { films, partnerPromo, checkedSource } from '../promoKit'

const profile = {referralCode:'DEMO29', referralLink:'https://brillaprep.org/ref/DEMO29'}
describe('Video Studio promotions', () => {
  it('ships distinct masters for all audiences', () => {
    expect(films.map(f => f.exam)).toEqual(['All exams','BECE','WASSCE','NSMQ'])
    expect(new Set(films.map(f=>f.digest)).size).toBe(films.length)
    expect(new Set(films.map(f=>f.key)).size).toBe(films.length)
  })
  it.each(films)('verifies the $key download and its matching preview', async film => {
    const path = 'public/partner-films/v1/' + film.key
    const blob = new Blob([readFileSync(path+'.mp4')])
    expect(await checkedSource(blob, film)).toBe(blob)
    expect(readFileSync(path+'.webp').subarray(8,12).toString()).toBe('WEBP')
    expect(film.duration-film.end).toBeGreaterThanOrEqual(5)
    expect(film.reveal).toBeLessThan(film.end)
    await expect(checkedSource(blob.slice(1), film)).rejects.toThrow()
    await expect(checkedSource(blob, {...film,digest:'corrupt'})).rejects.toThrow()
  })
  it('binds disclosures, link and caption to the signed-in profile',()=>{
    const promo = partnerPromo(films[1], profile, false)!
    expect(promo.caption).toContain(profile.referralLink)
    expect(promo.caption).toContain('I may earn commission')
    expect(promo.caption).not.toContain('Paid partnership')
    const paid = partnerPromo(films[2], {referralCode:'OTHER999',referralLink:'https://www.brillaprep.org/ref/OTHER999'},true)!
    expect(paid.caption).toContain('Paid partnership')
    expect(paid.caption).not.toContain(profile.referralCode)
    expect(paid.link).toBe('https://brillaprep.org/ref/OTHER999?v=turn')
  })
  it.each(['https://brillaprep.org/ref/SOMEONE','https://example.org/ref/DEMO29',profile.referralLink+'?next=x'])('rejects an incorrect link %s', referralLink=>{
    expect(partnerPromo(films[0], {...profile, referralLink},false)).toBeNull()
  })
})
