// Privacy policy: the November wording (30/11/2026, written for the live
// contact form) set in the July page layout (the authors-page header and the
// site's reading column). The page did not exist in July.
import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import JsonLd from '@/components/seo/JsonLd'
import { identityFor } from '@/lib/identity'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://law.pro.vn'

// The site's GTM container (same ID as the layout's snippet).
const GTM_ID = 'GTM-MZHSCX5N'

// Rendered per request like the other pages, so the CMS footer stays current.
export const dynamic = 'force-dynamic'

type Section = { heading: string; paragraphs: string[] }
type Policy = {
  title: string
  kicker: string
  description: string
  standfirst: string
  updated: string
  sections: Section[]
}

function policyFor(locale: Locale): Policy {
  const id = identityFor(locale)
  if (locale === 'en') {
    return {
      title: 'Privacy Policy',
      kicker: 'Privacy',
      description:
        'How the law.pro.vn website (The Jurion Review) processes data: the contact form, Google Tag Manager, the one necessary cookie, Cloudflare hosting and your rights.',
      standfirst:
        'This policy explains what data the law.pro.vn website processes when you visit, why it does so, and how you can exercise your rights over your personal data.',
      updated: 'Last updated: 30 November 2026',
      sections: [
        {
          heading: 'Who is responsible',
          paragraphs: [
            `The law.pro.vn website (The Jurion Review) is operated by ${id.companyName}, which is responsible for the processing of data described in this policy. Head Office: ${id.address}. Email: ${id.email}.`,
          ],
        },
        {
          heading: 'What data the website collects and why',
          paragraphs: [
            'When you only read the website, you are not asked for personal information, and there is no visitor account to create.',
            'When you send an enquiry through the form on the Contact page, the website collects what you enter: your full name, email address, phone number (optional), type of legal matter and message, and the language of the page you used. The website also records the time the enquiry was sent and some technical information sent by your browser: the address of the page from which you sent the form, your browser’s language setting and its identification string (user agent). This information is used to review your enquiry, to contact you where appropriate and to detect duplicate submissions.',
            'To limit repeated submissions, the website uses a one-way hashed form of your IP address and email address; your IP address is not stored with your enquiry.',
            'While the form is in operation, the Contact page uses Cloudflare Turnstile, loaded from challenges.cloudflare.com, to check that an enquiry is sent by a person and not by an automated program. Cloudflare processes some technical signals from your browser for this check.',
            'Your enquiry is stored in the website’s own content management system (CMS), in a database on Cloudflare’s infrastructure. The staff responsible are told of a new enquiry by an email sent through Google’s Gmail service; that email holds only a reference number and a sign-in link, and no details about you or your matter. Only people who have been granted access can read enquiries, after signing in to the website’s administration area.',
            'When you visit, the technical services described below may process technical data such as your IP address, browser type and the address of the page you are viewing, in order to deliver and protect the website. The website’s fonts and images are hosted on its own system and are not loaded from third-party servers. Apart from Google Tag Manager, the only outside code is the Cloudflare Turnstile check on the Contact page.',
          ],
        },
        {
          heading: 'Google Tag Manager and cookies',
          paragraphs: [
            'This website uses Google Tag Manager (GTM), a service of Google LLC, to manage measurement and analytics tools in one place. When a page loads, your browser connects to Google’s servers at www.googletagmanager.com to load the GTM code; Google may receive technical information such as your IP address, browser type and the address of the page you are viewing. GTM itself does not set cookies.',
            `As of the date of this policy, the website’s GTM container (${GTM_ID}) does not activate any measurement or advertising tool. The website therefore records no visitor statistics and sets no analytics or advertising cookies. When Jurion & Partners adds a measurement tool through GTM, such as Google Analytics, this policy will be updated to name the tool, the cookies it uses, their purpose and how long they are kept.`,
            'The content of legal consultations, client files and confidential client information is never passed to GTM or to any measurement system.',
          ],
        },
        {
          heading: 'The necessary cookie',
          paragraphs: [
            'The website uses one necessary cookie, NEXT_LOCALE, to remember the language you chose (Vietnamese or English). It expires when you close your browser and is not used for tracking.',
            'The content management area (/admin) is for Jurion & Partners staff only and uses its own sign-in cookies; visitors to the website never receive them.',
            'You can block or delete cookies in your browser settings; the website continues to work.',
          ],
        },
        {
          heading: 'Hosting',
          paragraphs: [
            'The website runs on Cloudflare infrastructure (Cloudflare Workers). Cloudflare processes IP addresses and request data in order to deliver the website and protect it against abnormal traffic. Google and Cloudflare may process the technical data described in this policy on servers located outside Vietnam.',
          ],
        },
        {
          heading: 'How long data is kept',
          paragraphs: [
            'Information sent through the contact form is kept for as long as needed to review and respond to your enquiry and to meet our legal obligations. Information you send us by email is kept on the same basis.',
          ],
        },
        {
          heading: 'Your rights',
          paragraphs: [
            'Under Vietnamese law on personal data protection, you have rights including the right to be informed about the processing of your personal data, to access it, to request its correction or deletion, to withdraw your consent and to object to its processing; requests are handled in accordance with the law and a lawyer’s professional obligations.',
          ],
        },
        {
          heading: 'Privacy requests',
          paragraphs: [
            `Please send requests about your personal data or about this policy to ${id.email}. We will consider and respond to them in accordance with the law.`,
          ],
        },
      ],
    }
  }
  return {
    title: 'Chính sách bảo mật',
    kicker: 'Quyền riêng tư',
    description:
      'Cách website law.pro.vn (The Jurion Review) xử lý dữ liệu: biểu mẫu liên hệ, Google Tag Manager, cookie cần thiết, hạ tầng Cloudflare và quyền của bạn đối với dữ liệu cá nhân.',
    standfirst:
      'Chính sách này giải thích những dữ liệu mà website law.pro.vn xử lý khi bạn truy cập, mục đích xử lý và cách bạn thực hiện quyền của mình đối với dữ liệu cá nhân.',
    updated: 'Cập nhật lần cuối: 30/11/2026',
    sections: [
      {
        heading: 'Đơn vị chịu trách nhiệm',
        paragraphs: [
          `Website law.pro.vn (The Jurion Review) do ${id.companyName} quản lý và chịu trách nhiệm đối với việc xử lý dữ liệu nêu trong chính sách này. Trụ sở chính: ${id.address}. Email: ${id.email}.`,
        ],
      },
      {
        heading: 'Dữ liệu website thu thập và mục đích sử dụng',
        paragraphs: [
          'Khi bạn chỉ đọc các trang của website, website không yêu cầu bạn cung cấp thông tin cá nhân và không có chức năng tạo tài khoản cho người đọc.',
          'Khi bạn gửi yêu cầu tư vấn qua biểu mẫu tại trang Liên hệ, website thu thập các thông tin bạn nhập: họ và tên, email, số điện thoại (không bắt buộc), loại vấn đề pháp lý, nội dung yêu cầu và ngôn ngữ của trang bạn đang dùng. Website cũng ghi nhận thời điểm gửi và một số thông tin kỹ thuật do trình duyệt gửi kèm: địa chỉ trang mà từ đó bạn gửi biểu mẫu, ngôn ngữ cài đặt của trình duyệt và chuỗi nhận dạng trình duyệt (user agent). Các thông tin này được sử dụng để xem xét yêu cầu, liên hệ lại với bạn khi phù hợp và kiểm tra các yêu cầu gửi trùng lặp.',
          'Để hạn chế việc gửi biểu mẫu lặp lại nhiều lần, website sử dụng giá trị băm một chiều (hash) của địa chỉ IP và địa chỉ email; địa chỉ IP không được lưu cùng yêu cầu của bạn.',
          'Khi biểu mẫu đang hoạt động, trang Liên hệ sử dụng dịch vụ Cloudflare Turnstile, được tải từ máy chủ challenges.cloudflare.com, để xác minh rằng yêu cầu được gửi bởi người dùng và không phải bởi chương trình tự động. Cloudflare xử lý một số tín hiệu kỹ thuật từ trình duyệt của bạn cho mục đích xác minh này.',
          'Yêu cầu của bạn được lưu trong hệ thống quản trị nội dung (CMS) riêng của website, trên cơ sở dữ liệu thuộc hạ tầng Cloudflare. Nhân sự phụ trách nhận thông báo có yêu cầu mới qua email được gửi bằng dịch vụ Gmail của Google; email thông báo chỉ gồm mã tiếp nhận và đường dẫn đăng nhập, không chứa thông tin của bạn hay nội dung vụ việc. Chỉ người được phân quyền mới xem được nội dung yêu cầu, sau khi đăng nhập khu vực quản trị của website.',
          'Khi bạn truy cập, các dịch vụ kỹ thuật nêu dưới đây có thể xử lý dữ liệu kỹ thuật như địa chỉ IP, loại trình duyệt và địa chỉ trang đang xem, nhằm cung cấp và bảo vệ website. Phông chữ và hình ảnh của website được lưu trữ trên chính hệ thống của website, không tải từ máy chủ của bên thứ ba. Ngoài Google Tag Manager, mã bên ngoài duy nhất là công cụ xác minh Cloudflare Turnstile trên trang Liên hệ.',
        ],
      },
      {
        heading: 'Google Tag Manager và cookie',
        paragraphs: [
          'Website sử dụng Google Tag Manager (GTM), dịch vụ của Google LLC, để quản lý tập trung các công cụ đo lường và phân tích hiệu quả website. Khi trang được tải, trình duyệt của bạn kết nối với máy chủ của Google tại www.googletagmanager.com để tải mã GTM; khi đó Google có thể nhận các thông tin kỹ thuật như địa chỉ IP, loại trình duyệt và địa chỉ trang đang xem. Bản thân GTM không đặt cookie.',
          `Tại ngày cập nhật chính sách này, vùng chứa GTM của website (${GTM_ID}) chưa kích hoạt công cụ đo lường hoặc quảng cáo nào. Vì vậy, website chưa ghi nhận số liệu truy cập và không đặt cookie phân tích hay cookie quảng cáo. Khi Công ty Luật Jurion & Partners bổ sung công cụ đo lường thông qua GTM, chẳng hạn Google Analytics, chính sách này sẽ được cập nhật để nêu rõ tên công cụ, cookie được sử dụng, mục đích và thời hạn lưu trữ.`,
          'Nội dung trao đổi tư vấn pháp luật, hồ sơ khách hàng và thông tin bảo mật của khách hàng không được đưa vào GTM hoặc bất kỳ hệ thống đo lường nào.',
        ],
      },
      {
        heading: 'Cookie cần thiết',
        paragraphs: [
          'Website sử dụng một cookie cần thiết tên NEXT_LOCALE để ghi nhớ ngôn ngữ bạn chọn (tiếng Việt hoặc tiếng Anh). Cookie này hết hạn khi bạn đóng trình duyệt và không được dùng để theo dõi.',
          'Khu vực quản trị nội dung (/admin) chỉ dành cho nhân sự của Công ty Luật Jurion & Partners và sử dụng cookie đăng nhập riêng; người truy cập website không nhận cookie này.',
          'Bạn có thể chặn hoặc xóa cookie trong phần cài đặt của trình duyệt; website vẫn hoạt động bình thường.',
        ],
      },
      {
        heading: 'Hạ tầng lưu trữ website',
        paragraphs: [
          'Website được vận hành trên hạ tầng Cloudflare (Cloudflare Workers). Cloudflare xử lý địa chỉ IP và dữ liệu yêu cầu truy cập để phân phối nội dung và bảo vệ website trước các truy cập bất thường. Google và Cloudflare có thể xử lý các dữ liệu kỹ thuật nêu trong chính sách này tại máy chủ đặt ngoài lãnh thổ Việt Nam.',
        ],
      },
      {
        heading: 'Thời gian lưu giữ dữ liệu',
        paragraphs: [
          'Thông tin gửi qua biểu mẫu liên hệ được lưu giữ trong thời gian cần thiết để xem xét, phản hồi yêu cầu của bạn và để thực hiện nghĩa vụ theo quy định của pháp luật. Thông tin bạn gửi cho chúng tôi qua email cũng được lưu giữ theo nguyên tắc này.',
        ],
      },
      {
        heading: 'Quyền của bạn',
        paragraphs: [
          'Theo quy định của pháp luật Việt Nam về bảo vệ dữ liệu cá nhân, bạn có các quyền, bao gồm: quyền được biết về việc xử lý dữ liệu cá nhân của mình, quyền truy cập dữ liệu, yêu cầu chỉnh sửa hoặc xóa dữ liệu, rút lại sự đồng ý và phản đối việc xử lý dữ liệu; yêu cầu được xử lý theo quy định của pháp luật và nghĩa vụ nghề nghiệp của luật sư.',
        ],
      },
      {
        heading: 'Liên hệ về quyền riêng tư',
        paragraphs: [
          `Mọi yêu cầu liên quan đến dữ liệu cá nhân của bạn hoặc đến chính sách này, vui lòng gửi đến ${id.email}. Chúng tôi sẽ xem xét và phản hồi theo quy định của pháp luật.`,
        ],
      },
    ],
  }
}

// The firm email inside a sentence becomes a mailto link.
function withEmailLink(text: string, email: string) {
  const at = text.indexOf(email)
  if (at < 0) return text
  return (
    <>
      {text.slice(0, at)}
      <a href={`mailto:${email}`} className="text-[var(--color-burgundy)] underline decoration-[var(--color-gold)] underline-offset-4">{email}</a>
      {text.slice(at + email.length)}
    </>
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}
  const policy = policyFor(locale)
  const path = locale === 'vi' ? '/chinh-sach-bao-mat' : '/privacy-policy'
  return {
    title: policy.title,
    description: policy.description,
    alternates: {
      canonical: `${SITE_URL}/${locale}${path}`,
      languages: { vi: `${SITE_URL}/vi/chinh-sach-bao-mat`, en: `${SITE_URL}/en/privacy-policy` },
    },
  }
}

export default async function PrivacyPolicy({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const tNav = await getTranslations({ locale, namespace: 'nav' })
  const policy = policyFor(locale as Locale)
  const { email } = identityFor(locale as Locale)
  const path = locale === 'vi' ? '/chinh-sach-bao-mat' : '/privacy-policy'

  return (
    <>
      {/* Header: same pattern as the July authors page. */}
      <section className="border-b border-[var(--color-line)]">
        <div className="wrap pt-16 lg:pt-24 pb-14">
          <Link
            href="/"
            className="inline-block font-[family-name:var(--font-inter)] text-[11px] uppercase tracking-[0.28em] text-[var(--color-ink-muted)] hover:text-[var(--color-burgundy)] mb-6"
          >
            ← {tNav('home')}
          </Link>
          <p className="eyebrow text-[var(--color-burgundy)] mb-7">{policy.kicker}</p>
          <h1 className="font-[family-name:var(--font-cormorant)] font-semibold text-5xl md:text-6xl lg:text-7xl leading-[1.02] tracking-tight text-[var(--color-ink)]">
            {policy.title}
          </h1>
          <p className="mt-7 max-w-3xl deck text-xl md:text-2xl">{policy.standfirst}</p>
          <p className="mt-6 font-[family-name:var(--font-inter)] text-[11px] uppercase tracking-[0.16em] text-[var(--color-ink-muted)]">
            {policy.updated}
          </p>
        </div>
      </section>

      <div className="wrap-read py-16">
        {policy.sections.map((section) => (
          <section key={section.heading} className="mb-12 last:mb-0">
            <h2 className="font-[family-name:var(--font-cormorant)] text-3xl leading-tight text-[var(--color-ink)] mb-5">
              {section.heading}
            </h2>
            {section.paragraphs.map((text, i) => (
              <p key={i} className="text-[1.05rem] leading-[1.8] text-[var(--color-body)] mb-5 last:mb-0">
                {withEmailLink(text, email)}
              </p>
            ))}
          </section>
        ))}
      </div>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: policy.title,
          description: policy.description,
          url: `${SITE_URL}/${locale}${path}`,
          inLanguage: locale === 'vi' ? 'vi-VN' : 'en-US',
          dateModified: '2026-11-30',
        }}
      />
    </>
  )
}
