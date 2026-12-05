/**
 * Header halaman standar 4SPACE dengan judul, subjudul, dan tombol aksi.
 */
export default function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-[#C4A46A]/20 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1B5140]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#52615B]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
