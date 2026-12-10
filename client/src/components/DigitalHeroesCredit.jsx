// Agency credit shown in every site footer. Logo is the official asset served by digitalheroesco.com.
const SITE = 'https://digitalheroesco.com/';
const LOGOS = {
  light: 'https://digitalheroesco.com/assets/brand/dh-logo-light-clean.webp', // dark artwork, for light backgrounds
  dark: 'https://digitalheroesco.com/assets/brand/dh-logo-dark-clean.webp', // cream artwork, for dark backgrounds
};

export default function DigitalHeroesCredit({ tone = 'light' }) {
  const onDark = tone === 'dark';
  return (
    <div className={`border-t ${onDark ? 'border-white/10' : 'border-gray-200'}`}>
      <div className="mx-auto flex max-w-7xl justify-center px-4 py-4 sm:px-6 lg:px-8">
        <a
          href={SITE}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Made with love by Digital Heroes"
          className={`group inline-flex items-center gap-2.5 rounded-full border px-4 py-1.5 text-xs transition duration-300 hover:-translate-y-0.5 ${
            onDark
              ? 'border-white/10 bg-white/5 text-white/70 hover:border-white/25 hover:bg-white/10 hover:text-white'
              : 'border-gray-200 bg-white/70 text-gray-500 shadow-sm hover:border-gray-300 hover:text-gray-900 hover:shadow-md'
          }`}
        >
          <span>Made with</span>
          <span className="dh-heart inline-block" aria-hidden="true">❤️</span>
          <span>by</span>
          <img
            src={onDark ? LOGOS.dark : LOGOS.light}
            alt="Digital Heroes"
            width="60"
            height="24"
            loading="lazy"
            className="h-6 w-auto transition duration-300 group-hover:scale-105"
          />
          <span className={`font-semibold tracking-wide ${onDark ? 'text-white' : 'text-gray-900'}`}>Digital Heroes</span>
        </a>
      </div>
    </div>
  );
}
