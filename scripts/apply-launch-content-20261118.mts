// Launch corrections of 18 November 2026 (Phase 1 review audit, law.pro.vn). Run with
// Payload's CLI against a deliberately selected local state (APOLO_LOCAL_STATE) before
// loading it into D1. Withdraws records that cannot stand, removes unsourced figures,
// unidentifiable judgments, misdescribed precedents, pasted statute text and abolished
// court names, and aligns the footer and the litigation-skills section with the review.
// Default is a read-only plan; pass --apply to write.
if (process.argv.slice(2).some(arg => arg !== '--apply')) throw new Error('Usage: payload run scripts/apply-launch-content-20261118.mts [-- --apply]')
const apply = process.argv.includes('--apply')

type LexNode = { type?: string; tag?: string; text?: string; value?: number; children?: LexNode[] }
type Op =
  | { op: 'replace'; find: string; with: string }
  | { op: 'deleteBlock'; startsWith: string }
  | { op: 'deleteSection'; startsWith: string }
type Replace = { find: string; with: string }
type LocaleEdit = { ops?: Op[]; excerpt?: Replace }
type ArticleEdit = { id: number; slug: string; withdraw?: string; vi?: LocaleEdit; en?: LocaleEdit }

const ARTICLES: ArticleEdit[] = [
  { id: 1, slug: 'thuc-tien-xet-xu-tranh-chap-hop-dong',
    vi: { excerpt: { find: 'bao gồm các bản án lệ, xu hướng áp dụng pháp luật và chiến lược tố tụng hiệu quả cho luật sư.', with: 'bao gồm xu hướng áp dụng pháp luật và chiến lược tố tụng cho luật sư.' }, ops: [
      { op: 'replace', find: 'Theo thống kê của Tòa án nhân dân tối cao (TANDTC), hàng năm các tòa án các cấp thụ lý và giải quyết hàng chục nghìn vụ tranh chấp liên quan đến hợp đồng dân sự, hợp đồng thương mại và hợp đồng lao động. ', with: '' },
      { op: 'deleteSection', startsWith: '2.1. Án lệ số 09/2016/AL' },
      { op: 'deleteSection', startsWith: '2.2. Án lệ số 42/2021/AL' },
      { op: 'replace', find: '2. Phân tích các bản án lệ quan trọng', with: '2. Một số vấn đề áp dụng pháp luật' },
      { op: 'replace', find: '2.3. Thực tiễn áp dụng Điều 420', with: '2.1. Thực tiễn áp dụng Điều 420' },
    ] },
    en: { excerpt: { find: 'including case law, legal application trends, and effective litigation strategies for practitioners.', with: 'including legal application trends and litigation strategies for practitioners.' }, ops: [
      { op: 'replace', find: 'According to statistics from the Supreme People\'s Court (SPC), courts at all levels accept and resolve tens of thousands of contract-related disputes annually, spanning civil contracts, commercial contracts, and labor contracts. ', with: '' },
      { op: 'deleteSection', startsWith: '2.1. Precedent No. 09/2016/AL' },
      { op: 'deleteSection', startsWith: '2.2. Precedent No. 42/2021/AL' },
      { op: 'replace', find: '2. Analysis of Key Case Law', with: '2. Selected Issues in Applying the Law' },
      { op: 'replace', find: '2.3. Practical Application of Article 420', with: '2.1. Practical Application of Article 420' },
    ] } },
  { id: 2, slug: 'xu-huong-xet-xu-ly-hon-tai-san-lon',
    vi: { ops: [{ op: 'replace', find: 'Điều 59 khoản 2 điểm b Luật HN&GĐ 2014 quy định: "Lao động của vợ, chồng trong gia đình được coi như lao động có thu nhập".', with: 'Điểm b khoản 2 Điều 59 Luật Hôn nhân và gia đình năm 2014 có quy định về lao động của vợ, chồng trong gia đình.' }] },
    en: { ops: [{ op: 'replace', find: 'Article 59, Paragraph 2(b) of the LMF 2014 provides: "The labor of spouses in the family shall be considered as income-generating labor."', with: 'Article 59, Paragraph 2(b) of the LMF 2014 addresses the labor of spouses within the family.' }] } },
  { id: 3, slug: 'chien-luoc-chuan-bi-ho-so-khoi-kien-dan-su',
    vi: { ops: [{ op: 'deleteBlock', startsWith: 'Thẩm quyền theo cấp tòa án:' }] },
    en: { ops: [{ op: 'deleteBlock', startsWith: 'Level Jurisdiction:' }] } },
  { id: 4, slug: 'ky-thuat-soan-don-khoi-kien-dung-quy-dinh',
    vi: { ops: [{ op: 'replace', find: ' Ví dụ: "Tòa án nhân dân quận Cầu Giấy, thành phố Hà Nội".', with: '' }] },
    en: { ops: [{ op: 'replace', find: ' Example: "People\'s Court of Cau Giay District, Hanoi City."', with: '' }] } },
  { id: 5, slug: 'danh-gia-chung-cu-tranh-chap-dat-dai',
    vi: { ops: [{ op: 'deleteBlock', startsWith: 'Tranh chấp không có GCNQSDĐ:' }] },
    en: { ops: [{ op: 'deleteBlock', startsWith: 'Disputes without LURC:' }] } },
  { id: 11, slug: 'thuc-tien-xet-xu-tranh-chap-dat-dai-tphcm', withdraw: 'Rests on unsourced court statistics, an unidentifiable judgment (45/2024/DS-PT), four precedents described contrary to anle.toaan.gov.vn (04/2016, 26/2018, 38/2020, 69/2023) and abolished district-level bodies.' },
  { id: 12, slug: 'xu-huong-xet-xu-tranh-chap-lao-dong-2025-2026',
    vi: { ops: [
      { op: 'replace', find: 'tại TAND TP.HCM, Hà Nội', with: 'tại TAND Thành phố Hồ Chí Minh, Hà Nội' },
      { op: 'deleteBlock', startsWith: 'Án lệ đáng chú ý: Bản án số 08/2024/LĐ-PT' },
      { op: 'deleteSection', startsWith: 'Phân tích bản án điển hình' },
    ] },
    en: { ops: [
      { op: 'replace', find: 'at HCMC and Hanoi People\'s Courts', with: 'at Ho Chi Minh City and Hanoi People\'s Courts' },
      { op: 'deleteBlock', startsWith: 'Notable case: Judgment No. 08/2024/LĐ-PT' },
      { op: 'deleteSection', startsWith: 'Analysis of Typical Judgments' },
    ] } },
  { id: 13, slug: 'thuc-tien-ap-dung-an-le-tai-viet-nam', withdraw: 'Describes precedents 26/2018, 01/2016 and 47/2021 contrary to anle.toaan.gov.vn, cites a precedent 52/2022/AL that the register does not list, and gives unsourced statistics for abolished court tiers.' },
  { id: 14, slug: 'phan-tich-ban-an-tranh-chap-thua-ke-dien-hinh', withdraw: 'Built on four judgments that cannot be identified (two attributed to abolished High Courts), describes precedent 05/2016 contrary to anle.toaan.gov.vn and gives unsourced statistics.' },
  { id: 15, slug: 'chien-luoc-chuan-bi-ho-so-tranh-chap-dat-dai',
    vi: { ops: [
      { op: 'replace', find: ' Theo thống kê, hơn 60% bản án đất đai bị sửa hoặc hủy ở cấp phúc thẩm có nguyên nhân từ việc thu thập chứng cứ không đầy đủ hoặc lập luận pháp lý thiếu chặt chẽ. Do đó, chuẩn bị hồ sơ toàn diện là yếu tố quyết định thắng lợi.', with: '' },
      { op: 'deleteSection', startsWith: '3.3. Viện dẫn án lệ' },
    ] },
    en: { ops: [
      { op: 'replace', find: ' Statistics show that over 60% of land judgments amended or annulled on appeal result from incomplete evidence collection or weak legal arguments. Therefore, comprehensive case preparation is the decisive factor for success.', with: '' },
      { op: 'deleteSection', startsWith: '3.3. Case Law Citations' },
    ] } },
  { id: 16, slug: 'ky-thuat-soan-hop-dong-phong-ngua-tranh-chap',
    vi: { ops: [
      { op: 'replace', find: 'Theo thống kê của TAND Tối cao, tranh chấp hợp đồng chiếm khoảng 30% tổng số vụ án dân sự và kinh doanh thương mại hàng năm. Phần lớn các tranh chấp này xuất phát từ', with: 'Nhiều tranh chấp hợp đồng xuất phát từ' },
      { op: 'deleteBlock', startsWith: 'Ví dụ thực tiễn: Trong bản án số 28/2024/KDTM-PT' },
      { op: 'replace', find: 'Địa điểm trọng tài: TP.HCM.', with: 'Địa điểm trọng tài: Thành phố Hồ Chí Minh.' },
    ] },
    en: { ops: [
      { op: 'replace', find: 'According to Supreme People\'s Court statistics, contract disputes account for approximately 30% of all civil and commercial cases annually. Most of these disputes stem from', with: 'Many contract disputes stem from' },
      { op: 'deleteBlock', startsWith: 'Practical example: In Judgment No. 28/2024/KDTM-PT' },
      { op: 'replace', find: 'Place of arbitration: HCMC.', with: 'Place of arbitration: Ho Chi Minh City.' },
    ] } },
  { id: 17, slug: 'chien-luoc-dam-phan-hoa-giai-hieu-qua',
    vi: { ops: [{ op: 'replace', find: 'Theo thống kê của TAND Tối cao, tỷ lệ hòa giải thành trong vụ án dân sự đạt khoảng 55-60% (giai đoạn 2023-2025), cho thấy phần lớn tranh chấp có thể giải quyết mà không cần xét xử. ', with: '' }] },
    en: { ops: [{ op: 'replace', find: 'According to Supreme People\'s Court statistics, the mediation success rate in civil cases reached approximately 55-60% (2023-2025), indicating most disputes can be resolved without trial. ', with: '' }] } },
  { id: 18, slug: 'giam-dinh-tu-phap-trong-vu-an-dan-su',
    vi: { excerpt: { find: ', giá trị pháp lý và bài học thực tiễn.', with: ' và giá trị pháp lý.' }, ops: [
      { op: 'replace', find: 'Theo Điều 2 Luật Giám định tư pháp 2012, giám định tư pháp là "việc người giám định tư pháp sử dụng kiến thức, phương tiện, phương pháp khoa học, kỹ thuật, nghiệp vụ để kết luận về chuyên môn những vấn đề có liên quan đến hoạt động khởi tố, điều tra, truy tố, xét xử và thi hành án."', with: 'Khái niệm giám định tư pháp được quy định tại Điều 2 Luật Giám định tư pháp năm 2012.' },
      { op: 'deleteBlock', startsWith: 'Áp dụng thực tiễn: Trong bản án số 35/2024/DS-PT' },
      { op: 'deleteSection', startsWith: 'Bài học thực tiễn' },
    ] },
    en: { excerpt: { find: ', legal value, and practical lessons for practitioners.', with: ' and legal value.' }, ops: [
      { op: 'replace', find: 'Under Article 2 of the 2012 Forensic Assessment Law, forensic assessment is "the use of knowledge, instruments, scientific and technical methods by forensic assessors to provide expert conclusions on professional matters related to prosecution, investigation, trial, and judgment enforcement."', with: 'Forensic assessment is defined in Article 2 of the 2012 Forensic Assessment Law.' },
      { op: 'deleteBlock', startsWith: 'Practical application: In Judgment No. 35/2024/DS-PT' },
      { op: 'deleteSection', startsWith: 'Practical Lessons' },
    ] } },
  { id: 19, slug: 'thu-thap-bao-quan-chung-cu-dien-tu', withdraw: 'Duplicates "Vai trò của chứng cứ điện tử trong tố tụng Việt Nam" (review item 16) and cites an unidentifiable district-court judgment (45/2024/DS-ST).' },
  { id: 20, slug: 'danh-gia-chung-cu-trong-tranh-chap-hop-dong',
    vi: { ops: [
      { op: 'replace', find: ' - Chi phí cơ hội (theo Án lệ số 52/2022/AL)', with: ' - Chi phí cơ hội' },
      { op: 'deleteSection', startsWith: 'Bài học từ thực tiễn xét xử' },
    ] },
    en: { ops: [
      { op: 'replace', find: ' - Opportunity costs (per Case Law No. 52/2022/AL)', with: ' - Opportunity costs' },
      { op: 'deleteSection', startsWith: 'Lessons from Adjudication Practice' },
    ] } },
  { id: 24, slug: 'nghe-thuat-thuyet-phuc-hoi-dong-xet-xu',
    vi: { ops: [
      { op: 'replace', find: ' Nghiên cứu tâm lý cho thấy người nghe ghi nhớ tốt nhất 3 ý chính.', with: '' },
      { op: 'deleteBlock', startsWith: 'Chuẩn bị: 80% thành công' },
    ] },
    en: { ops: [
      { op: 'replace', find: ' Research shows listeners best remember 3 key points.', with: '' },
      { op: 'deleteBlock', startsWith: 'Preparation: 80% of success' },
    ] } },
  { id: 25, slug: 'luat-su-va-tri-tue-nhan-tao', withdraw: 'Duplicates "Thách thức và cơ hội cho luật sư Việt Nam trong thời đại AI" (review item 18) and gives an unsourced 60-70% figure.' },
  { id: 26, slug: 'binh-luan-an-le-09-2016-hop-dong-mua-ban-nha', withdraw: 'Describes Án lệ 09/2016/AL as a house-sale case; anle.toaan.gov.vn records a goods-sale dispute on late-payment interest. Also pastes statute text and states an unsourced claim about the firm.' },
  { id: 27, slug: 'binh-luan-an-le-42-2021-boi-thuong-vi-pham-hop-dong', withdraw: 'Describes Án lệ 42/2021/AL as a damages case; anle.toaan.gov.vn records a consumer\'s choice of court under a standard-form contract with an arbitration clause. Also pastes statute text.' },
  { id: 28, slug: 'binh-luan-vu-an-ly-hon-yeu-to-nuoc-ngoai', withdraw: 'Case commentary without a judgment number or date; names an abolished High Court and pastes statute text.' },
  { id: 29, slug: 'binh-luan-tranh-chap-co-dong-thieu-so', withdraw: 'Case commentary without a judgment number or date; states an unsourced success-rate claim about the firm.' },
]

const LITIGATION_SKILLS = {
  id: 4,
  vi: { description: 'Phân tích kỹ năng tranh tụng tại phiên tòa, gồm trình bày và tranh luận, xét hỏi nhân chứng, phản bác lập luận của đối phương, viết bản luận cứ và thuyết phục hội đồng xét xử.' },
  en: { name: 'Litigation Skills', description: 'Analysis of courtroom advocacy skills, including oral argument, witness examination, rebutting opposing arguments, writing legal briefs and persuading the trial panel.' },
}
// address.txt BRANCH_VN_NAME / BRANCH_EN_NAME and the review sheet item 10 (email under each office).
const BRANCH = {
  vi: { from: 'Chi nhánh Đông Sài Gòn', name: 'Chi nhánh Đông Sài Gòn - Công ty Luật Apolo Lawyers' },
  en: { from: 'East Saigon Branch', name: 'EAST SAI GON BRANCH - APOLO LAWYERS LAWFIRM' },
}
const EMAIL = 'contact@apolo.com.vn'

// Checked on every article that stays published, both languages, after the edits.
const FORBIDDEN: RegExp[] = [
  /Án lệ số \d|Case Law No\.|Precedent No\./, /cấp cao|cấp huyện|High Court|[Dd]istrict (People's )?[Cc]ourt|UBND cấp huyện|district\/provincial/,
  /TP\.\s?HCM|TP\. Hồ Chí Minh|HCMC/, /[Bb]ản án số|Judgment No\./, /[Tt]heo thống kê|[Ss]tatistics/, /Apolo Lawyers (đã|has)/,
]

function textOf(node: LexNode): string {
  if (typeof node.text === 'string') return node.text
  return (node.children ?? []).map(textOf).join('')
}
function textNodes(node: LexNode, out: LexNode[] = []): LexNode[] {
  if (typeof node.text === 'string') out.push(node)
  for (const child of node.children ?? []) textNodes(child, out)
  return out
}
function renumber(list: LexNode) {
  (list.children ?? []).forEach((item, index) => { if (typeof item.value === 'number') item.value = index + 1 })
}
function applyOp(root: LexNode, op: Op): string {
  const blocks = root.children ?? []
  if (op.op === 'replace') {
    const hits = textNodes(root).filter(n => (n.text as string).includes(op.find))
    const count = hits.reduce((sum, n) => sum + (n.text as string).split(op.find).length - 1, 0)
    if (count !== 1) throw new Error(`replace expected 1 match, found ${count}: ${op.find.slice(0, 80)}`)
    hits[0].text = (hits[0].text as string).replace(op.find, op.with)
    return `replaced: ${op.find.slice(0, 90)}`
  }
  if (op.op === 'deleteSection') {
    const starts = blocks.flatMap((b, i) => b.type === 'heading' && textOf(b).trim().startsWith(op.startsWith) ? [i] : [])
    if (starts.length !== 1) throw new Error(`section expected 1 heading, found ${starts.length}: ${op.startsWith}`)
    const level = Number(String(blocks[starts[0]].tag).slice(1))
    let end = starts[0] + 1
    while (end < blocks.length && !(blocks[end].type === 'heading' && Number(String(blocks[end].tag).slice(1)) <= level)) end++
    const removed = blocks.splice(starts[0], end - starts[0])
    return `removed section (${removed.length} blocks): ${removed.map(b => textOf(b).slice(0, 60)).join(' | ')}`
  }
  const found: { parent: LexNode[]; index: number; list?: LexNode }[] = []
  blocks.forEach((block, index) => {
    if (block.type === 'list') {
      (block.children ?? []).forEach((item, itemIndex) => {
        if (textOf(item).trim().startsWith(op.startsWith)) found.push({ parent: block.children as LexNode[], index: itemIndex, list: block })
      })
    } else if (textOf(block).trim().startsWith(op.startsWith)) found.push({ parent: blocks, index })
  })
  if (found.length !== 1) throw new Error(`block expected 1 match, found ${found.length}: ${op.startsWith}`)
  const [hit] = found
  const [removed] = hit.parent.splice(hit.index, 1)
  if (hit.list) {
    if (!hit.list.children?.length) blocks.splice(blocks.indexOf(hit.list), 1)
    else renumber(hit.list)
  }
  return `removed block: ${textOf(removed).slice(0, 120)}`
}

const { getPayload } = await import('payload')
const { default: config } = await import('../src/payload.config.js')
const { disposeBindings } = await import('../src/lib/cloudflare.js')
try {
  const payload = await getPayload({ config })
  const report: Record<string, unknown>[] = []
  const base = { collection: 'articles' as const, overrideAccess: true, depth: 0 }

  for (const edit of ARTICLES) {
    const current = await payload.findByID({ ...base, id: edit.id, draft: true, locale: 'vi' })
    if (current.slug !== edit.slug) throw new Error(`Article ${edit.id} is ${current.slug}, expected ${edit.slug}`)
    if (current._status !== 'published') { report.push({ id: edit.id, slug: edit.slug, action: 'skip-not-published', status: current._status }); continue }
    if (edit.withdraw) {
      if (apply) await payload.update({ ...base, id: edit.id, draft: false, data: { _status: 'draft' } })
      report.push({ id: edit.id, slug: edit.slug, action: apply ? 'withdrawn' : 'withdraw', reason: edit.withdraw })
      continue
    }
    // English first: reading time is not localized and the Vietnamese save should set it last.
    for (const locale of ['en', 'vi'] as const) {
      const localeEdit = edit[locale]
      if (!localeEdit) continue
      const doc = await payload.findByID({ ...base, id: edit.id, draft: true, locale, fallbackLocale: false })
      const content = structuredClone(doc.content) as unknown as { root: LexNode }
      const steps = (localeEdit.ops ?? []).map(op => applyOp(content.root, op))
      const data: Record<string, unknown> = { content, _status: 'published' }
      if (localeEdit.excerpt) {
        const excerpt = doc.excerpt ?? ''
        if (excerpt.split(localeEdit.excerpt.find).length !== 2) throw new Error(`excerpt match failed for ${edit.id}/${locale}`)
        data.excerpt = excerpt.replace(localeEdit.excerpt.find, localeEdit.excerpt.with)
        steps.push(`excerpt: ${data.excerpt as string}`)
      }
      const leftover = FORBIDDEN.filter(re => re.test(textOf(content.root)) || re.test(String(data.excerpt ?? doc.excerpt ?? '')) || re.test(doc.title))
      if (apply) await payload.update({ ...base, id: edit.id, locale, draft: false, data: data as never })
      report.push({ id: edit.id, slug: edit.slug, locale, action: apply ? 'edited' : 'edit', steps, leftover: leftover.map(String) })
    }
  }

  // Every article that stays published, after the edits (or as planned), checked for the same patterns.
  const withdrawn = new Set(ARTICLES.filter(a => a.withdraw).map(a => a.id))
  const remaining = await payload.find({ ...base, draft: true, locale: 'all' as never, limit: 500, pagination: false, sort: 'id' })
  const stays = remaining.docs.filter(doc => doc._status === 'published' && !withdrawn.has(doc.id))
  const scan: Record<string, unknown>[] = []
  for (const doc of stays) {
    for (const locale of ['vi', 'en'] as const) {
      const fields = doc as unknown as { title?: Record<string, string>; excerpt?: Record<string, string>; content?: Record<string, { root: LexNode }> }
      const edited = ARTICLES.find(a => a.id === doc.id)?.[locale]
      if (edited && !apply) continue // planned edits are checked above
      const text = [fields.title?.[locale], fields.excerpt?.[locale], fields.content?.[locale] ? textOf(fields.content[locale].root) : ''].join('\n')
      const hits = FORBIDDEN.filter(re => re.test(text)).map(String)
      if (hits.length) scan.push({ id: doc.id, slug: doc.slug, locale, hits })
    }
  }

  // Litigation-skills section (review item 17).
  for (const locale of ['vi', 'en'] as const) {
    const category = await payload.findByID({ collection: 'categories', id: LITIGATION_SKILLS.id, locale, depth: 0, overrideAccess: true })
    if (category.slug !== 'ky-nang-tranh-tung') throw new Error('Category 4 is not ky-nang-tranh-tung')
    const data = LITIGATION_SKILLS[locale]
    if (apply) await payload.update({ collection: 'categories', id: LITIGATION_SKILLS.id, locale, overrideAccess: true, depth: 0, data })
    report.push({ collection: 'categories', id: LITIGATION_SKILLS.id, locale, action: apply ? 'updated' : 'update', from: { name: category.name, description: category.description }, to: data })
  }

  // Footer: full branch names and the shared email under both offices (review item 10), section label (item 17).
  for (const locale of ['vi', 'en'] as const) {
    const footer = await payload.findGlobal({ slug: 'footer', locale, depth: 0, overrideAccess: true }) as unknown as {
      offices?: { id?: string; label?: string; name?: string; address?: string; email?: string; phones?: string }[]
      linkColumns?: { id?: string; heading?: string; links?: { id?: string; label?: string; href?: string; external?: boolean }[] }[]
    }
    const offices = structuredClone(footer.offices ?? [])
    const branch = offices.filter(o => o.name === BRANCH[locale].from || o.name === BRANCH[locale].name)
    if (branch.length !== 1) throw new Error(`footer ${locale}: branch office not found`)
    const changes: string[] = []
    if (branch[0].name !== BRANCH[locale].name) { changes.push(`branch name: ${branch[0].name} -> ${BRANCH[locale].name}`); branch[0].name = BRANCH[locale].name }
    for (const office of offices) if (!office.email) { changes.push(`email added under ${office.label}`); office.email = EMAIL }
    const linkColumns = structuredClone(footer.linkColumns ?? [])
    if (locale === 'en') {
      const links = linkColumns.flatMap(c => c.links ?? []).filter(l => l.href === '/procedural-practice-vietnam')
      if (links.length !== 1) throw new Error('footer en: litigation-skills link not found')
      if (links[0].label !== LITIGATION_SKILLS.en.name) { changes.push(`link label: ${links[0].label} -> ${LITIGATION_SKILLS.en.name}`); links[0].label = LITIGATION_SKILLS.en.name }
    }
    if (apply && changes.length) await payload.updateGlobal({ slug: 'footer', locale, overrideAccess: true, depth: 0, data: { offices, linkColumns } as never })
    report.push({ global: 'footer', locale, action: apply ? 'updated' : 'update', changes })
  }

  const count = (action: string) => report.filter(item => item.action === action).length
  for (const item of report) console.log(JSON.stringify(item))
  console.log(JSON.stringify({ scanOfOtherPublished: scan }))
  console.log(JSON.stringify({ apply, withdraw: count(apply ? 'withdrawn' : 'withdraw'), edits: count(apply ? 'edited' : 'edit'),
    publishedAfter: stays.length, leftovers: report.filter(item => Array.isArray(item.leftover) && item.leftover.length).length }))
} finally { await disposeBindings() }
