/**
 * Komponen logo resmi 4SPACE berbasis aset /4space_logo.svg.
 * Memotong area kosong vertikal pada viewBox 1440x810 secara proporsional
 * agar logo tampil sejajar dan proporsional di navbar maupun footer.
 */

const SIZE_CLASSES = {
  xs: 'h-[18px] w-[60px]',
  sm: 'h-[20px] w-[66px]',
  md: 'h-[24px] w-[79px]',
  lg: 'h-[28px] w-[92px]',
};

export default function BrandLogo({ size = 'md', className = '', onDark = false }) {
  const boxClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  const logoMark = (
    <span
      className={`relative inline-block shrink-0 overflow-hidden align-middle select-none ${boxClass} ${
        onDark ? '' : className
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/4space_logo.svg"
        alt="4SPACE Hotel"
        width={1440}
        height={810}
        decoding="async"
        className="pointer-events-none absolute left-0 top-0 h-auto w-full max-w-none -translate-y-[18.7%]"
      />
    </span>
  );

  if (onDark) {
    return (
      <span
        className={`inline-flex items-center rounded-sm bg-[#F2EEE4] px-2.5 py-1 ${className}`}
      >
        {logoMark}
      </span>
    );
  }

  return logoMark;
}
