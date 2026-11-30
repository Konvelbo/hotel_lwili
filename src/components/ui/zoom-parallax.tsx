'use client';

import { useEffect, useRef } from 'react';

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
		const container = containerRef.current;
		if (!container) return;

		let containerTop = 0;
		let scrollDistance = 1;
		let isNearViewport = false;
		let pendingRaf: number | null = null;
		let lastProgress = -1;

		const measure = () => {
			const rect = container.getBoundingClientRect();
			const scrollTop = window.scrollY || document.documentElement.scrollTop;
			containerTop = rect.top + scrollTop;
			scrollDistance = Math.max(1, container.offsetHeight - window.innerHeight);
		};

		const applyTransforms = () => {
			pendingRaf = null;
			const scrollPos = window.scrollY || document.documentElement.scrollTop;
			const rawProgress = (scrollPos - containerTop) / scrollDistance;
			const progress = Math.min(1, Math.max(0, rawProgress));
			if (Math.abs(progress - lastProgress) < 0.0005) return;
			lastProgress = progress;

			for (let idx = 0; idx < layerRefs.current.length; idx++) {
				const layer = layerRefs.current[idx];
				if (!layer) continue;

				const maxScale = SCALE_FACTORS[idx % SCALE_FACTORS.length];
				const currentScale = 1 + progress * (maxScale - 1);
				layer.style.transform = `scale3d(${currentScale.toFixed(4)}, ${currentScale.toFixed(4)}, 1)`;

				if (idx !== 0) {
					if (progress > 0.55) {
						const fadeProgress = (progress - 0.55) / 0.35;
						layer.style.opacity = Math.max(0, 1 - fadeProgress * 1.3).toFixed(3);
					} else if (layer.style.opacity !== '1') {
						layer.style.opacity = '1';
					}
				}
			}
		};

		// Mise à jour sur scroll UNIQUEMENT lorsque la section est visible (0 boucle rAF au repos)
		const scheduleUpdate = () => {
			if (!isNearViewport || pendingRaf !== null) return;
			pendingRaf = requestAnimationFrame(applyTransforms);
		};

		const observer = new IntersectionObserver(
			(entries) => {
				isNearViewport = entries.some((e) => e.isIntersecting);
				if (isNearViewport) {
					measure();
					scheduleUpdate();
				}
			},
			{ rootMargin: '250px' },
		);
		observer.observe(container);

		const handleResize = () => {
			measure();
			scheduleUpdate();
		};

		measure();
		applyTransforms();
		window.addEventListener('scroll', scheduleUpdate, { passive: true });
		window.addEventListener('resize', handleResize, { passive: true });

		return () => {
			observer.disconnect();
			window.removeEventListener('scroll', scheduleUpdate);
			window.removeEventListener('resize', handleResize);
			if (pendingRaf !== null) cancelAnimationFrame(pendingRaf);
		};
	}, []);

	return (
		<div ref={containerRef} className={`relative h-[250vh] ${className}`}>
			<div className="sticky top-0 h-screen overflow-hidden flex items-center justify-center">
				{images.map(({ src, alt, title, category }, index) => {
					return (
						<div
							key={index}
							ref={(el) => {
								layerRefs.current[index] = el;
							}}
							style={{ transform: 'scale3d(1, 1, 1)' }}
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
								className="pointer-events-auto cursor-pointer relative h-[25vh] w-[25vw] overflow-hidden rounded-none shadow-[0_12px_36px_rgba(0,0,0,0.45)] border border-white/10 group transition-[border-color,box-shadow] duration-300 hover:border-amber-400/80"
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
