const companyImages = [
  {
    src: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=640&q=80',
    alt: 'Modern glass office towers in a business district',
  },
  {
    src: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=640&q=80',
    alt: 'Bright, modern open-plan company office',
  },
  {
    src: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=640&q=80',
    alt: 'Colleagues collaborating around a table',
  },
  {
    src: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=640&q=80',
    alt: 'Contemporary office interior with shared work tables',
  },
  {
    src: 'https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=640&q=80',
    alt: 'Business team working together in a meeting',
  },
  {
    src: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=640&q=80',
    alt: 'Office workspace with desks and natural light',
  },
  {
    src: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=640&q=80',
    alt: 'Professional workspace with modern office furniture',
  },
]

function ImageGroup({ duplicate = false }) {
  return (
    <div className="company-marquee-group" aria-hidden={duplicate || undefined}>
      {companyImages.map(({ src, alt }) => (
        <div className="company-marquee-card" key={src}>
          <img
            src={src}
            alt={duplicate ? '' : alt}
            loading="lazy"
            decoding="async"
            width="640"
            height="420"
          />
        </div>
      ))}
    </div>
  )
}

export default function CompanyMarquee() {
  return (
    <section className="company-marquee-section" aria-label="Company and workplace images">
      <div className="company-marquee-viewport" tabIndex={0}>
        <div className="company-marquee-track">
          <ImageGroup />
          <ImageGroup duplicate />
        </div>
      </div>
    </section>
  )
}
