'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
	getCurrentScrollY,
	subscribeSmoothScroll,
} from '@/lib/smoothScroll';
import { predecodeImagesIdle } from '@/lib/imagePredecode';

export interface ParallaxImage {
	src: string;
	alt?: string;
	title?: string;
	category?: string;
}

export interface ZoomParallaxProps {
	/** Array of images to be displayed in the parallax effect max 7 images */
	images: ParallaxImage[];
	className?: string;
}

const DESKTOP_SCALE_FACTORS = [3.6, 4.2, 4.8, 4.4, 4.8, 5.2, 5.5];
const MOBILE_BREAKPOINT_PX = 768;
const MOBILE_CENTER_START_SCALE = 0.48;

export function ZoomParallax({ images, className = '' }: ZoomParallaxProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const stickyRef = useRef<HTMLDivElement>(null);
	const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
	const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
	const captionOverlayRef = useRef<HTMLDivElement>(null);

	const hoveredIndexRef = useRef<number | null>(null);
	const mobileActiveIndexRef = useRef<number>(0);
	const mobileManualTapRef = useRef<boolean>(false);
	const isMobileRef = useRef<boolean>(false);
	const currentProgressRef = useRef<number>(0);

	const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
	const [isMobileViewport, setIsMobileViewport] = useState<boolean>(false);
	const [mobileActiveIndex, setMobileActiveIndex] = useState<number>(0);

	useEffect(() => {
		predecodeImagesIdle(
			images.map((img) => img.src),
			500,
		);
	}, [images]);

	const syncCaptionOverlay = useCallback(() => {
		const overlay = captionOverlayRef.current;
		const sticky = stickyRef.current;
		if (!overlay || !sticky) return;

		const isMobile = isMobileRef.current;
		const idx = isMobile ? mobileActiveIndexRef.current : hoveredIndexRef.current;
		if (idx === null) {
			overlay.style.opacity = '0';
			return;
		}

		const card = cardRefs.current[idx];
		const layer = layerRefs.current[idx];
		if (!card || !layer) {
			overlay.style.opacity = '0';
			return;
		}

		// Si le calque latéral est masqué au scroll profond, masquer la légende
		if (
			layer.style.visibility === 'hidden' ||
			(layer.style.opacity !== '' && Number(layer.style.opacity) < 0.08)
		) {
			// Sur mobile, si une carte latérale disparaît au scroll, revenir sur la carte centrale (0)
			if (isMobile && idx !== 0) {
				mobileActiveIndexRef.current = 0;
				mobileManualTapRef.current = false;
				setMobileActiveIndex(0);
			}
			overlay.style.opacity = '0';
			return;
		}

		const stickyRect = sticky.getBoundingClientRect();
		const cardRect = card.getBoundingClientRect();

		const left = Math.max(0, cardRect.left - stickyRect.left);
		const top = Math.max(0, cardRect.top - stickyRect.top);
		const right = Math.min(stickyRect.width, cardRect.right - stickyRect.left);
		const bottom = Math.min(stickyRect.height, cardRect.bottom - stickyRect.top);
		const width = Math.max(0, right - left);
		const height = Math.max(0, bottom - top);

		if (width < 40 || height < 40) {
			overlay.style.opacity = '0';
			return;
		}

		overlay.style.left = `${left.toFixed(1)}px`;
		overlay.style.top = `${top.toFixed(1)}px`;
		overlay.style.width = `${width.toFixed(1)}px`;
		overlay.style.height = `${height.toFixed(1)}px`;

		if (isMobile) {
			// Sur mobile, le texte apparaît en douceur dès que la photo s'agrandit (ou immédiatement au toucher)
			const mobileOpacity = mobileManualTapRef.current
				? 1
				: Math.min(1, Math.max(0, (currentProgressRef.current - 0.08) / 0.32));
			overlay.style.opacity = mobileOpacity.toFixed(3);
		} else {
			overlay.style.opacity = '1';
		}
	}, []);

	useEffect(() => {
		syncCaptionOverlay();
	}, [hoveredIndex, isMobileViewport, mobileActiveIndex, syncCaptionOverlay]);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		let containerTop = 0;
		let scrollDistance = 1;
		let isNearViewport = false;
		let lastProgress = -1;
		const layerHiddenState: boolean[] = [];

		const setWillChange = (active: boolean) => {
			const value = active ? 'transform, opacity' : 'auto';
			for (let idx = 0; idx < layerRefs.current.length; idx++) {
				const layer = layerRefs.current[idx];
				if (layer) {
					layer.style.willChange = value;
				}
			}
		};

		const measure = () => {
			const mobileNow = window.innerWidth < MOBILE_BREAKPOINT_PX;
			if (mobileNow !== isMobileRef.current) {
				isMobileRef.current = mobileNow;
				setIsMobileViewport(mobileNow);
				lastProgress = -1;
			}
			const rect = container.getBoundingClientRect();
			const scrollTop = window.scrollY || document.documentElement.scrollTop;
			containerTop = rect.top + scrollTop;
			scrollDistance = Math.max(1, container.offsetHeight - window.innerHeight);
		};

		const applyTransforms = (scrollPos: number) => {
			const rawProgress = (scrollPos - containerTop) / scrollDistance;
			const progress = Math.min(1, Math.max(0, rawProgress));
			if (Math.abs(progress - lastProgress) < 0.00005) return;
			lastProgress = progress;
			currentProgressRef.current = progress;

			const isMobile = isMobileRef.current;

			for (let idx = 0; idx < layerRefs.current.length; idx++) {
				const layer = layerRefs.current[idx];
				if (!layer) continue;

				if (idx !== 0) {
					const fadeStart = isMobile ? 0.42 : 0.55;
					const fadeRange = isMobile ? 0.34 : 0.35;
					if (progress > fadeStart) {
						const fadeProgress = (progress - fadeStart) / fadeRange;
						const nextOpacity = Math.max(0, 1 - fadeProgress * 1.3);
						if (nextOpacity <= 0.002) {
							if (!layerHiddenState[idx]) {
								layer.style.opacity = '0';
								layer.style.visibility = 'hidden';
								layerHiddenState[idx] = true;
							}
							continue;
						}
						if (layerHiddenState[idx]) {
							layer.style.visibility = 'visible';
							layerHiddenState[idx] = false;
						}
						layer.style.opacity = nextOpacity.toFixed(3);
					} else {
						if (layerHiddenState[idx]) {
							layer.style.visibility = 'visible';
							layerHiddenState[idx] = false;
						}
						if (layer.style.opacity !== '1') {
							layer.style.opacity = '1';
						}
					}
				}

				if (isMobile && idx === 0) {
					// Mobile : la carte centrale est rendue à sa taille finale 1:1 (90vw × 70svh)
					// et zoomée de 0.48 -> 1.00 : JAMAIS > 1.0, donc 100 % nette (zéro pixelisation / flou) !
					const mobileScale =
						MOBILE_CENTER_START_SCALE +
						progress * (1 - MOBILE_CENTER_START_SCALE);
					layer.style.transform = `scale3d(${mobileScale.toFixed(4)}, ${mobileScale.toFixed(4)}, 1)`;
				} else {
					const maxScale = isMobile
						? Math.min(2.6, DESKTOP_SCALE_FACTORS[idx % DESKTOP_SCALE_FACTORS.length] * 0.55)
						: DESKTOP_SCALE_FACTORS[idx % DESKTOP_SCALE_FACTORS.length];
					const currentScale = 1 + progress * (maxScale - 1);
					layer.style.transform = `scale3d(${currentScale.toFixed(4)}, ${currentScale.toFixed(4)}, 1)`;
				}
			}

			if (isMobile || hoveredIndexRef.current !== null) {
				syncCaptionOverlay();
			}
		};

		// Synchronisé sur la même frame que Lenis + GSAP (0 frame de retard, 0 boucle rAF au repos)
		const unsubscribeScroll = subscribeSmoothScroll((scrollPos) => {
			if (!isNearViewport) return;
			applyTransforms(scrollPos);
		});

		const observer = new IntersectionObserver(
			(entries) => {
				const nextNear = entries.some((e) => e.isIntersecting);
				if (nextNear !== isNearViewport) {
					isNearViewport = nextNear;
					setWillChange(nextNear);
				}
				if (isNearViewport) {
					measure();
					applyTransforms(getCurrentScrollY());
				}
			},
			{ rootMargin: '320px' },
		);
		observer.observe(container);

		let resizeObserver: ResizeObserver | null = null;
		if (typeof ResizeObserver !== 'undefined') {
			resizeObserver = new ResizeObserver(() => {
				measure();
				if (isNearViewport) applyTransforms(getCurrentScrollY());
			});
			resizeObserver.observe(container);
		}

		const handleResize = () => {
			measure();
			applyTransforms(getCurrentScrollY());
			syncCaptionOverlay();
		};

		measure();
		applyTransforms(getCurrentScrollY());
		window.addEventListener('resize', handleResize, { passive: true });

		return () => {
			observer.disconnect();
			resizeObserver?.disconnect();
			unsubscribeScroll();
			window.removeEventListener('resize', handleResize);
			setWillChange(false);
		};
	}, [syncCaptionOverlay]);

	const handleCardEnter = (index: number) => {
		if (isMobileRef.current) return;
		hoveredIndexRef.current = index;
		setHoveredIndex(index);
	};

	const handleCardLeave = (index: number) => {
		if (isMobileRef.current) return;
		if (hoveredIndexRef.current === index) {
			hoveredIndexRef.current = null;
			setHoveredIndex(null);
		}
	};

	const handleCardClick = (index: number) => {
		if (!isMobileRef.current) return;
		mobileActiveIndexRef.current = index;
		mobileManualTapRef.current = true;
		setMobileActiveIndex(index);
		syncCaptionOverlay();
	};

	const activeCaptionIndex = isMobileViewport ? mobileActiveIndex : hoveredIndex;
	const activeCaptionImage =
		activeCaptionIndex !== null ? images[activeCaptionIndex] : null;

	return (
		<div
			ref={containerRef}
			data-zoom-parallax-root="true"
			className={`relative h-[220vh] md:h-[250vh] [contain:layout_style] ${className}`}
		>
			<div
				ref={stickyRef}
				onMouseLeave={() => {
					if (isMobileRef.current) return;
					hoveredIndexRef.current = null;
					setHoveredIndex(null);
				}}
				className="sticky top-0 h-screen overflow-hidden flex items-center justify-center"
			>
				{images.map(({ src, alt }, index) => {
					const isCenter = index === 0;
					return (
						<div
							key={index}
							ref={(el) => {
								layerRefs.current[index] = el;
							}}
							style={{
								transform: 'scale3d(1, 1, 1)',
								backfaceVisibility: 'hidden',
							}}
							className={`pointer-events-none absolute top-0 flex h-full w-full items-center justify-center ${
								isCenter ? 'z-10 md:z-0' : 'z-0'
							} ${
								index === 1
									? '[&>div]:!-top-[30vh] [&>div]:!left-[5vw] [&>div]:!h-[26vh] [&>div]:!w-[42vw] md:[&>div]:!h-[30vh] md:[&>div]:!w-[35vw]'
									: ''
							} ${
								index === 2
									? '[&>div]:!-top-[10vh] [&>div]:!-left-[30vw] [&>div]:!h-[34vh] [&>div]:!w-[28vw] md:[&>div]:!-left-[25vw] md:[&>div]:!h-[45vh] md:[&>div]:!w-[20vw]'
									: ''
							} ${
								index === 3
									? '[&>div]:!left-[32vw] [&>div]:!h-[22vh] [&>div]:!w-[30vw] md:[&>div]:!left-[27.5vw] md:[&>div]:!h-[25vh] md:[&>div]:!w-[25vw]'
									: ''
							} ${
								index === 4
									? '[&>div]:!top-[28vh] [&>div]:!left-[8vw] [&>div]:!h-[22vh] [&>div]:!w-[32vw] md:[&>div]:!top-[27.5vh] md:[&>div]:!left-[5vw] md:[&>div]:!h-[25vh] md:[&>div]:!w-[20vw]'
									: ''
							} ${
								index === 5
									? '[&>div]:!top-[28vh] [&>div]:!-left-[28vw] [&>div]:!h-[22vh] [&>div]:!w-[34vw] md:[&>div]:!top-[27.5vh] md:[&>div]:!-left-[22.5vw] md:[&>div]:!h-[25vh] md:[&>div]:!w-[30vw]'
									: ''
							} ${
								index === 6
									? '[&>div]:!top-[22vh] [&>div]:!left-[30vw] [&>div]:!h-[16vh] [&>div]:!w-[22vw] md:[&>div]:!top-[22.5vh] md:[&>div]:!left-[25vw] md:[&>div]:!h-[15vh] md:[&>div]:!w-[15vw]'
									: ''
							} `}
						>
							<div
								ref={(el) => {
									cardRefs.current[index] = el;
								}}
								data-parallax-card={index}
								onMouseEnter={() => handleCardEnter(index)}
								onMouseLeave={() => handleCardLeave(index)}
								onClick={() => handleCardClick(index)}
								className={
									isCenter
										? 'pointer-events-auto cursor-pointer relative h-[70svh] w-[90vw] md:h-[25vh] md:w-[25vw] overflow-hidden rounded-none shadow-[0_12px_36px_rgba(0,0,0,0.45)] border border-white/15 group transition-colors duration-200 hover:border-amber-400/80 [contain:layout_style]'
										: 'pointer-events-auto cursor-pointer relative h-[25vh] w-[25vw] overflow-hidden rounded-none shadow-[0_12px_36px_rgba(0,0,0,0.45)] border border-white/10 group transition-colors duration-200 hover:border-amber-400/80 [contain:layout_style]'
								}
							>
								<img
									src={src || '/placeholder.svg'}
									alt={alt || `Parallax image ${index + 1}`}
									className="h-full w-full object-cover rounded-none select-none transition-transform duration-500 ease-out group-hover:scale-105"
									loading={isCenter ? 'eager' : 'lazy'}
									decoding="async"
								/>
							</div>
						</div>
					);
				})}

				{/* Légende rendue hors des calques zoomés (échelle 1:1 native → zéro flou sur mobile et desktop) */}
				{activeCaptionImage?.title && (
					<div
						ref={captionOverlayRef}
						data-parallax-caption-overlay="true"
						style={{ opacity: 0 }}
						className="pointer-events-none absolute z-30 overflow-hidden transition-opacity duration-200 ease-out @container"
					>
						<div className="absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-[#0c0a09]/92 via-[#0c0a09]/70 to-transparent px-4 pt-14 pb-5 @[420px]:px-7 @[420px]:pt-20 @[420px]:pb-7 @[760px]:px-10 @[760px]:pt-28 @[760px]:pb-9">
							{activeCaptionImage.category && (
								<span className="font-sans text-xs font-medium uppercase tracking-[0.16em] text-[#fcd34d] @[420px]:text-base @[760px]:text-2xl">
									{activeCaptionImage.category}
								</span>
							)}
							<p className="mt-1 font-sans text-lg font-semibold uppercase tracking-[0.05em] leading-tight text-white @[420px]:mt-1.5 @[420px]:text-2xl @[760px]:mt-2 @[760px]:text-4xl @[1020px]:text-5xl">
								{activeCaptionImage.title}
							</p>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
