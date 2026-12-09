import motherHeroImg from '../../assets/illustrations/mother-hero.jpg';
import nutritionThaliImg from '../../assets/illustrations/nutrition-thali.jpg';
import familyCareImg from '../../assets/illustrations/family-care.jpg';
import hospitalBagImg from '../../assets/illustrations/hospital-bag.jpg';
import newbornPeaceImg from '../../assets/illustrations/newborn-peace.jpg';

/**
 * Editorial spot-art illustrations generated on Warm Alabaster (#FAF9F6).
 * Uses `mix-blend-multiply` so cream backdrops dissolve seamlessly into
 * borderless editorial surfaces without rectangular image frames.
 */

export function MotherWarmHeroArt({ className = 'w-48 sm:w-56', alt = '' }) {
  return (
    <img
      src={motherHeroImg}
      alt={alt}
      aria-hidden={alt === ''}
      className={`animate-fetal-float select-none object-contain mix-blend-multiply ${className}`}
    />
  );
}

export function NutritionPlateArt({ className = 'w-44 sm:w-52', alt = '' }) {
  return (
    <img
      src={nutritionThaliImg}
      alt={alt}
      aria-hidden={alt === ''}
      className={`select-none object-contain mix-blend-multiply transition-transform duration-500 hover:scale-[1.03] ${className}`}
    />
  );
}

export function FamilyLoopArt({ className = 'w-44 sm:w-52', alt = '' }) {
  return (
    <img
      src={familyCareImg}
      alt={alt}
      aria-hidden={alt === ''}
      className={`select-none object-contain mix-blend-multiply ${className}`}
    />
  );
}

export function HospitalBagArt({ className = 'w-32 sm:w-40', alt = '' }) {
  return (
    <img
      src={hospitalBagImg}
      alt={alt}
      aria-hidden={alt === ''}
      className={`select-none object-contain mix-blend-multiply ${className}`}
    />
  );
}

export function NewbornPeaceArt({ className = 'w-28 sm:w-36', alt = '' }) {
  return (
    <img
      src={newbornPeaceImg}
      alt={alt}
      aria-hidden={alt === ''}
      className={`animate-fetal-float select-none object-contain mix-blend-multiply ${className}`}
    />
  );
}
