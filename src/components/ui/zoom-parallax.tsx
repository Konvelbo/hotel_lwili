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

// Facteurs de zoom cinématographiques calibrés pour un effet équilibré et ultra-léger
const SCALE_FACTORS = [3.6, 4.2, 4.8, 4.4, 4.8, 5.2, 5.5];

export function ZoomParallax({ images, className = '' }: ZoomParallaxProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const layerRefs = useRef<(HTMLDivElement | null)[]>([]);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		let containerTop = 0;
		let scrollDistance = 1;

		// Mesures mises en cache : calculées uniquement au montage et au redimensionnement (0 layout thrashing au scroll)
		const measure = () => {
			if (!container) return;
			const rect = container.getBoundingClientRect();
			const scrollTop = window.scrollY || document.documentElement.scrollTop;
			containerTop = rect.top + scrollTop;
			scrollDistance = Math.max(1, container.offsetHeight - window.innerHeight);
		};

		measure();
		window.addEventListener('resize', measure, { passive: true });

		// Mise à jour directe 100% GPU Compositor (scale3d + opacity) ultra-légère (zéro saccade, 60 FPS constants)
		const updateTransforms = (scrollPos: number) => {
			const rawProgress = (scrollPos - containerTop) / scrollDistance;
			const progress = Math.min(1, Math.max(0, rawProgress));

			for (let idx = 0; idx < layerRefs.current.length; idx++) {
				const layer = layerRefs.current[idx];
				if (!layer) continue;

				const maxScale = SCALE_FACTORS[idx % SCALE_FACTORS.length];
				const currentScale = 1 + progress * (maxScale - 1);

				layer.style.transform = `scale3d(${currentScale.toFixed(4)}, ${currentScale.toFixed(4)}, 1)`;

				// Optimisation de la VRAM : les couches périphériques (1 à 6)
				// s'estompent doucement vers la fin du zoom quand elles sortent de l'écran
				if (idx !== 0) {
					if (progress > 0.55) {
						const fadeProgress = (progress - 0.55) / 0.35;
						const opacity = Math.max(0, 1 - fadeProgress * 1.3);
						layer.style.opacity = opacity.toFixed(3);
					} else {
						layer.style.opacity = '1';
					}
				}
			}
		};

		// Boucle de rendu RAF ultra-légère synchronisée avec chaque frame du navigateur
		let rafId: number;
		let lastScroll = -1;

		const tick = () => {
			const currentScroll = window.scrollY || document.documentElement.scrollTop;
			if (currentScroll !== lastScroll) {
				lastScroll = currentScroll;
				updateTransforms(currentScroll);
			}
			rafId = requestAnimationFrame(tick);
		};

		// Rendu initial immédiat
		measure();
		updateTransforms(window.scrollY || document.documentElement.scrollTop);
		rafId = requestAnimationFrame(tick);

		return () => {
			window.removeEventListener('resize', measure);
			cancelAnimationFrame(rafId);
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
							className={`pointer-events-none absolute top-0 flex h-full w-full items-center justify-center will-change-transform ${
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
								className="pointer-events-auto cursor-pointer relative h-[25vh] w-[25vw] overflow-hidden rounded-none shadow-[0_12px_36px_rgba(0,0,0,0.5)] border border-white/10 group transition-[border-color,box-shadow] duration-300 hover:border-amber-400/80 hover:shadow-[0_20px_50px_rgba(245,158,11,0.25)] transform-gpu"
								style={{
									backfaceVisibility: 'hidden',
									WebkitBackfaceVisibility: 'hidden',
									transform: 'translateZ(0)',
								}}
							>
								<img
									src={src || '/placeholder.svg'}
									alt={alt || `Parallax image ${index + 1}`}
									className="h-full w-full object-cover rounded-none select-none transition-transform duration-500 ease-out group-hover:scale-105 will-change-transform transform-gpu"
									loading="eager"
									decoding="async"
									style={{
										backfaceVisibility: 'hidden',
										WebkitBackfaceVisibility: 'hidden',
										transform: 'translateZ(0)',
										imageRendering: '-webkit-optimize-contrast',
									}}
								/>
								{title && (
									<div className="absolute inset-x-0 bottom-0 pt-8 pb-3.5 px-3.5 sm:px-4 bg-gradient-to-t from-black/95 via-black/70 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end">
										{category && (
											<span
												className="text-[10px] font-mono tracking-widest text-amber-300 uppercase mb-0.5 font-medium"
												style={{ textShadow: '0 1px 2px rgba(0,0,0,0.95)' }}
											>
												{category}
											</span>
										)}
										<p
											className="text-white text-xs sm:text-sm font-mono uppercase tracking-wider font-semibold truncate antialiased"
											style={{ textShadow: '0 1px 2px rgba(0,0,0,0.95), 0 0 1px rgba(0,0,0,0.9)' }}
										>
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
