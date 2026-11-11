'use client';

import { useScroll, useTransform, motion } from 'framer-motion';
import { useRef } from 'react';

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

export function ZoomParallax({ images, className = '' }: ZoomParallaxProps) {
	const container = useRef<HTMLDivElement>(null);
	const { scrollYProgress } = useScroll({
		target: container,
		offset: ['start start', 'end end'],
	});

	const scale4 = useTransform(scrollYProgress, [0, 1], [1, 4]);
	const scale5 = useTransform(scrollYProgress, [0, 1], [1, 5]);
	const scale6 = useTransform(scrollYProgress, [0, 1], [1, 6]);
	const scale8 = useTransform(scrollYProgress, [0, 1], [1, 8]);
	const scale9 = useTransform(scrollYProgress, [0, 1], [1, 9]);

	const scales = [scale4, scale5, scale6, scale5, scale6, scale8, scale9];

	return (
		<div ref={container} className={`relative h-[300vh] ${className}`}>
			<div className="sticky top-0 h-screen overflow-hidden flex items-center justify-center">
				{images.map(({ src, alt, title, category }, index) => {
					const scale = scales[index % scales.length];

					return (
						<motion.div
							key={index}
							style={{ scale }}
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
								className="pointer-events-auto cursor-pointer relative h-[25vh] w-[25vw] overflow-hidden rounded-none shadow-[0_20px_50px_rgba(0,0,0,0.6)] border border-white/10 group transition-[border-color,box-shadow] duration-300 hover:border-amber-400/70 hover:shadow-[0_25px_60px_rgba(245,158,11,0.25)] transform-gpu"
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
						</motion.div>
					);
				})}
			</div>
		</div>
	);
}
