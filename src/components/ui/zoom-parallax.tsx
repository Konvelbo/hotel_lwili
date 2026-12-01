'use client';

import { useEffect, useRef } from 'react';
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

const SCALE_FACTORS = [3.6, 4.2, 4.8, 4.4, 4.8, 5.2, 5.5];

export function ZoomParallax({ images, className = '' }: ZoomParallaxProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const layerRefs = useRef<(HTMLDivElement | null)[]>([]);

	useEffect(() => {
		predecodeImagesIdle(
			images.map((img) => img.src),
			500,
		);
	}, [images]);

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

			for (let idx = 0; idx < layerRefs.current.length; idx++) {
				const layer = layerRefs.current[idx];
				if (!layer) continue;

				if (idx !== 0) {
					if (progress > 0.55) {
						const fadeProgress = (progress - 0.55) / 0.35;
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

				const maxScale = SCALE_FACTORS[idx % SCALE_FACTORS.length];
				const currentScale = 1 + progress * (maxScale - 1);
				layer.style.transform = `scale3d(${currentScale.toFixed(4)}, ${currentScale.toFixed(4)}, 1)`;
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
	}, []);

	return (
		<div ref={containerRef} className={`relative h-[250vh] [contain:layout_style] ${className}`}>
			<div className="sticky top-0 h-screen overflow-hidden flex items-center justify-center">
				{images.map(({ src, alt, title, category }, index) => {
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
								index === 1
									? '[&>div]:!-top-[30vh] [&>div]:!left-[5vw] [&>div]:!h-[30vh] [&>div]:!w-[35vw]'
									: ''
							} ${
								index === 2
									? '[&>div]:!-top-[10vh] [&>div]:!-left-[25vw] [&>div]:!h-[45vh] [&>div]:!w-[20vw]'
									: ''
							} ${
								index === 3
									? '[&>div]:!left-[27.5vw] [&>div]:!h-[25vh] [&>div]:!w-[25vw]'
									: ''
							} ${
								index === 4
									? '[&>div]:!top-[27.5vh] [&>div]:!left-[5vw] [&>div]:!h-[25vh] [&>div]:!w-[20vw]'
									: ''
							} ${
								index === 5
									? '[&>div]:!top-[27.5vh] [&>div]:!-left-[22.5vw] [&>div]:!h-[25vh] [&>div]:!w-[30vw]'
									: ''
							} ${
								index === 6
									? '[&>div]:!top-[22.5vh] [&>div]:!left-[25vw] [&>div]:!h-[15vh] [&>div]:!w-[15vw]'
									: ''
							} `}
						>
							<div
								data-parallax-card={index}
								className="pointer-events-auto cursor-pointer relative h-[25vh] w-[25vw] overflow-hidden rounded-none shadow-[0_12px_36px_rgba(0,0,0,0.45)] border border-white/10 group transition-colors duration-300 hover:border-amber-400/80 [contain:layout_style]"
							>
								<img
									src={src || '/placeholder.svg'}
									alt={alt || `Parallax image ${index + 1}`}
									className="h-full w-full object-cover rounded-none select-none transition-transform duration-500 ease-out group-hover:scale-105"
									loading="lazy"
									decoding="async"
								/>
								{title && (
									<div className="absolute inset-x-0 bottom-0 pt-8 pb-3.5 px-3.5 sm:px-4 bg-gradient-to-t from-black/95 via-black/70 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end">
										{category && (
											<span className="text-[11px] font-sans tracking-widest text-amber-300 uppercase mb-0.5 font-medium">
												{category}
											</span>
										)}
										<p className="text-white text-xs sm:text-sm font-sans uppercase tracking-wider font-semibold truncate">
											{title}
										</p>
									</div>
								)}
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
}
