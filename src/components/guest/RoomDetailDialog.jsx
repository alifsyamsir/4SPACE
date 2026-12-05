'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { IconX } from '@/components/icons';
import { formatRupiah } from '@/lib/format';

function IconChevronLeft({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function IconChevronRight({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function IconArrowRight({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

export default function RoomDetailDialog({
  roomTypes = [],
  activeIndex,
  onChangeIndex,
  onClose,
  onReserve,
  onFilterByRoomType,
  getRoomTypeImage,
  checkInTime = '14:00 WITA',
  checkOutTime = '12:00 WITA',
}) {
  const dialogRef = useRef(null);
  const hasSelection = typeof activeIndex === 'number' && roomTypes[activeIndex];
  const activeRoom = hasSelection ? roomTypes[activeIndex] : null;
  const totalSlides = roomTypes.length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (hasSelection) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [hasSelection]);

  // Fallback light-dismiss untuk browser tanpa HTMLDialogElement.prototype.closedBy
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }

    const isOutside = (e) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  // Navigasi galeri dengan tombol panah kiri/kanan saat modal terbuka
  useEffect(() => {
    if (!hasSelection || totalSlides <= 1) return;

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangeIndex((activeIndex - 1 + totalSlides) % totalSlides);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangeIndex((activeIndex + 1) % totalSlides);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasSelection, activeIndex, totalSlides, onChangeIndex]);

  const handlePrev = () => {
    if (totalSlides <= 1) return;
    onChangeIndex((activeIndex - 1 + totalSlides) % totalSlides);
  };

  const handleNext = () => {
    if (totalSlides <= 1) return;
    onChangeIndex((activeIndex + 1) % totalSlides);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="room-dialog-title"
      onClose={() => onClose?.()}
      className="hotel-dialog m-auto max-h-[92vh] w-[min(92vw,920px)] overflow-y-auto rounded-[2px] border border-[#C4A46A]/40 bg-[#F2EEE4] p-0 text-[#1C2622] shadow-[0_28px_64px_-24px_rgba(20,32,28,0.55)] open:block"
    >
      {activeRoom ? (
        <div className="grid md:grid-cols-[1.15fr_1fr]">
          {/* Kolom Kiri: Pratinjau Foto & Navigasi Galeri */}
          <div className="flex flex-col bg-[#E6E2D8]">
            <div className="relative aspect-[4/3] w-full flex-1 overflow-hidden bg-[#E5DEC9] md:min-h-[340px]">
              <Image
                key={activeRoom.id}
                src={getRoomTypeImage(activeRoom.name)}
                alt={`Foto kamar ${activeRoom.name} di 4SPACE Hotel`}
                fill
                sizes="(max-width: 768px) 92vw, 500px"
                className="hotel-gallery-image object-cover"
              />

              <span className="absolute left-0 top-0 z-10 rounded-br-xl bg-[#DFC896] px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#1B5140]">
                {activeRoom.name}
              </span>

              {totalSlides > 1 && (
                <>
                  <span className="absolute right-3 top-3 z-10 rounded-full bg-[#14201C]/70 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[#F2EEE4] backdrop-blur-xs">
                    {activeIndex + 1} / {totalSlides}
                  </span>

                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Foto kamar sebelumnya"
                    className="group/prev absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#F2EEE4]/90 text-[#1B5140] shadow-sm transition duration-200 hover:bg-[#F2EEE4] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
                  >
                    <IconChevronLeft className="h-4 w-4 transition-transform duration-200 motion-safe:group-hover/prev:-translate-x-0.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Foto kamar berikutnya"
                    className="group/next absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#F2EEE4]/90 text-[#1B5140] shadow-sm transition duration-200 hover:bg-[#F2EEE4] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
                  >
                    <IconChevronRight className="h-4 w-4 transition-transform duration-200 motion-safe:group-hover/next:translate-x-0.5" />
                  </button>
                </>
              )}
            </div>

            {totalSlides > 1 && (
              <div
                className="grid grid-cols-4 gap-1.5 border-t border-[#C4A46A]/25 bg-[#EAE4D5] p-2.5"
                aria-label="Pilih tipe kamar dalam galeri"
              >
                {roomTypes.map((rt, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => onChangeIndex(idx)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className={`group/thumb relative cursor-pointer overflow-hidden rounded-[2px] border text-left transition ${
                        isCurrent
                          ? 'border-[#1B5140] ring-1 ring-[#1B5140]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full bg-[#E5DEC9]">
                        <Image
                          src={getRoomTypeImage(rt.name)}
                          alt=""
                          fill
                          sizes="120px"
                          className="object-cover transition-transform duration-300 group-hover/thumb:scale-105"
                        />
                      </div>
                      <span className="block truncate bg-[#F2EEE4]/95 px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#1B5140]">
                        {rt.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Kolom Kanan: Detail Kamar & Aksi */}
          <div className="flex flex-col justify-between p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C4A46A]">
                    Kategori Kamar
                  </p>
                  <h1 id="room-dialog-title" className="mt-1 text-2xl font-bold text-[#1B5140]">
                    {activeRoom.name}
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup detail kamar"
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#52615B] transition hover:bg-[#1B5140]/8 hover:text-[#1B5140] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
                >
                  <IconX className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3 border-y border-[#C4A46A]/30 py-3.5">
                <div>
                  <p className="text-xs text-[#52615B]">Tarif per malam</p>
                  <p className="text-xl font-bold tabular-nums text-[#1B5140]">
                    {formatRupiah(activeRoom.price_per_night)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#52615B]">Kapasitas</p>
                  <p className="text-sm font-semibold tabular-nums text-[#1C2622]">
                    Maks. {activeRoom.capacity} tamu
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#1C2622]">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52615B]">
                    Fasilitas &amp; Kenyamanan
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#1C2622]">
                    {activeRoom.description ||
                      'Dilengkapi pendingin ruangan, koneksi Wi-Fi stabil, televisi, serta kamar mandi dalam dengan air panas.'}
                  </p>
                </div>

                <div className="rounded-lg border border-[#C4A46A]/25 bg-[#F8F5EE] px-4 py-3 text-xs text-[#52615B]">
                  <p className="font-semibold text-[#1B5140]">
                    {activeRoom.available_units > 0
                      ? `${activeRoom.available_units} dari ${activeRoom.total_units} kamar tipe ${activeRoom.name} tersedia saat ini`
                      : `Seluruh ${activeRoom.total_units} unit tipe ${activeRoom.name} sedang terisi`}
                  </p>
                  <p className="mt-1">
                    Check-in {checkInTime} &middot; Check-out {checkOutTime}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => onFilterByRoomType?.(activeRoom.id)}
                className="flex-1 cursor-pointer rounded-xl border border-[#1B5140]/35 bg-[#F8F5EE] px-4 py-2.5 text-center text-sm font-semibold text-[#1B5140] transition hover:border-[#1B5140] hover:bg-[#1B5140]/6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
              >
                Cek Unit Tersedia
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onReserve?.();
                }}
                className="btn-4space-primary group/res flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
              >
                <span>Reservasi Kamar</span>
                <IconArrowRight className="h-4 w-4 transition-transform duration-200 motion-safe:group-hover/res:translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
