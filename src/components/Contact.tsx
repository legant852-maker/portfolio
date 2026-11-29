import {motion} from 'motion/react';
import {ArrowUpRight, Instagram, Phone} from 'lucide-react';

const LINKS = [
  {
    label: 'INSTAGRAM',
    value: '@ayushpawar05_',
    href: 'https://instagram.com/ayushpawar05_',
    icon: Instagram,
    id: 'contact-instagram-ayushpawar05',
  },
  {
    label: 'INSTAGRAM',
    value: '@itzayyusssh',
    href: 'https://instagram.com/itzayyusssh',
    icon: Instagram,
    id: 'contact-instagram-itzayyusssh',
  },
  {
    label: 'CALL',
    value: '90963 24037',
    href: 'tel:9096324037',
    icon: Phone,
    id: 'contact-phone',
  },
];

export const Contact = () => (
  <section
    id="contact"
    data-testid="contact-section"
    className="border-t border-white/10"
  >
    <div className="mx-auto max-w-[1600px] px-5 sm:px-8 py-20 sm:py-28">
      <motion.div
        initial={{opacity: 0, y: 40}}
        whileInView={{opacity: 1, y: 0}}
        viewport={{once: true, amount: 0.15}}
        transition={{duration: 1, ease: [0.16, 1, 0.3, 1]}}
      >
        <div className="font-mono text-xs tracking-[0.25em] text-zinc-400 mb-4">
          ( CONTACT )
        </div>
        <h2 className="font-display text-6xl sm:text-8xl lg:text-9xl text-white leading-[0.85] mb-12 sm:mb-16">
          GOT A CUT
          <br />
          <span className="text-outline">IN MIND?</span>
        </h2>
      </motion.div>

      <ul className="border-t border-white/10">
        {LINKS.map(({label, value, href, icon: Icon, id}, i) => (
          <motion.li
            key={id}
            initial={{opacity: 0, y: 24}}
            whileInView={{opacity: 1, y: 0}}
            viewport={{once: true, amount: 0.15}}
            transition={{
              duration: 0.8,
              delay: i * 0.1,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="border-b border-white/10"
          >
            <a
              href={href}
              target={href.startsWith('http') ? '_blank' : undefined}
              rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
              data-testid={id}
              className="group relative flex items-center justify-between gap-4 py-6 sm:py-8 overflow-hidden"
            >
              <span className="absolute inset-0 bg-white origin-bottom scale-y-0 group-hover:scale-y-100 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" />
              <span className="relative flex items-center gap-4 sm:gap-8 min-w-0">
                <span className="font-mono text-xs tracking-[0.25em] text-zinc-400 group-hover:text-black/60 w-24 shrink-0 hidden sm:block transition-colors">
                  {label}
                </span>
                <Icon className="w-5 h-5 sm:hidden text-zinc-300 group-hover:text-black shrink-0" />
                <span className="font-display text-3xl sm:text-5xl lg:text-6xl text-white group-hover:text-black group-hover:translate-x-3 transition-[transform,color] duration-500 truncate">
                  {value}
                </span>
              </span>
              <ArrowUpRight className="relative w-6 h-6 sm:w-8 sm:h-8 text-white group-hover:text-[#E11D48] group-hover:rotate-45 transition-[transform,color] duration-500 shrink-0" />
            </a>
          </motion.li>
        ))}
      </ul>
    </div>
  </section>
);
