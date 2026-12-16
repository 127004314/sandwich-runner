import React from 'react';
import { getIngredientIcon } from '../game/iconCache';
import { IngredientType } from '../game/types';

interface IngredientPictureProps {
  type: IngredientType;
  className?: string;
}

export const IngredientPicture: React.FC<IngredientPictureProps> = ({
  type,
  className = 'h-7 w-7 sm:h-8 sm:w-8',
}) => {
  const icon3d = getIngredientIcon(type);
  if (icon3d) {
    return (
      <img
        src={icon3d}
        alt={type}
        draggable={false}
        className={`${className} object-contain drop-shadow-[0_3px_4px_rgba(15,23,42,0.22)]`}
      />
    );
  }

  switch (type) {
    case 'tomato':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Tomato">
          <circle cx="20" cy="20" r="16" fill="#dc2626" stroke="#991b1b" strokeWidth="2" />
          <circle cx="20" cy="20" r="12" fill="#ef4444" />
          <circle cx="20" cy="20" r="9" fill="#fca5a5" opacity="0.55" />
          <ellipse cx="15" cy="16" rx="1.6" ry="2.4" fill="#fef08a" transform="rotate(-25 15 16)" />
          <ellipse cx="25" cy="16" rx="1.6" ry="2.4" fill="#fef08a" transform="rotate(25 25 16)" />
          <ellipse cx="15" cy="24" rx="1.6" ry="2.4" fill="#fef08a" transform="rotate(25 15 24)" />
          <ellipse cx="25" cy="24" rx="1.6" ry="2.4" fill="#fef08a" transform="rotate(-25 25 24)" />
          <circle cx="20" cy="20" r="2.2" fill="#fee2e2" />
        </svg>
      );

    case 'lettuce':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Lettuce">
          <path
            d="M8 22 C6 14, 13 8, 20 10 C27 7, 35 13, 33 21 C35 28, 28 34, 20 32 C12 34, 6 29, 8 22 Z"
            fill="#16a34a"
            stroke="#14532d"
            strokeWidth="2"
          />
          <path
            d="M11 21 C10 15, 15 11, 20 13 C25 11, 30 15, 29 21 C30 26, 25 30, 20 28 C15 30, 10 26, 11 21 Z"
            fill="#4ade80"
          />
          <path d="M20 29 L20 14 M20 23 L14 18 M20 20 L26 16" stroke="#bbf7d0" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'cheese':
    case 'goldencheese': {
      const fill = type === 'goldencheese' ? '#fde047' : '#fbbf24';
      const dark = type === 'goldencheese' ? '#ca8a04' : '#d97706';
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Cheese">
          <path
            d="M6 25 L20 9 L35 19 L34 30 L6 30 Z"
            fill={fill}
            stroke={dark}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M6 25 L34 25 L34 30 L6 30 Z" fill="#f59e0b" opacity="0.85" />
          <circle cx="16" cy="21" r="2.4" fill={dark} opacity="0.55" />
          <circle cx="25" cy="20" r="1.9" fill={dark} opacity="0.55" />
          <circle cx="21" cy="27" r="1.6" fill="#92400e" opacity="0.55" />
        </svg>
      );
    }

    case 'patty':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Burger Patty">
          <ellipse cx="20" cy="23" rx="15" ry="9" fill="#5c2810" stroke="#3b1706" strokeWidth="2" />
          <ellipse cx="20" cy="19" rx="15" ry="8.5" fill="#7c3616" stroke="#3b1706" strokeWidth="2" />
          <path d="M11 16 L17 21 M18 14 L24 20 M25 16 L29 20" stroke="#3b1706" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'egg':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Fried Egg">
          <path
            d="M10 18 C8 12, 15 7, 22 9 C30 8, 35 15, 32 22 C33 29, 25 34, 18 31 C11 32, 6 26, 10 18 Z"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="2"
          />
          <circle cx="21" cy="20" r="6.5" fill="#facc15" stroke="#eab308" strokeWidth="1.5" />
          <circle cx="19" cy="18" r="2" fill="#fef9c3" />
        </svg>
      );

    case 'bacon':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Bacon">
          <path
            d="M6 25 C11 18, 17 29, 23 22 C28 16, 31 23, 35 17 L33 11 C29 17, 26 10, 21 16 C15 23, 9 12, 4 19 Z"
            fill="#b91c1c"
            stroke="#7f1d1d"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M6 22 C11 15, 17 26, 23 19 C28 13, 31 20, 34 14"
            fill="none"
            stroke="#fecaca"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'pickle':
    case 'cucumber': {
      const outer = type === 'pickle' ? '#15803d' : '#16a34a';
      const inner = type === 'pickle' ? '#86efac' : '#bbf7d0';
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label={type === 'pickle' ? 'Pickle' : 'Cucumber'}>
          <circle cx="20" cy="20" r="15" fill={outer} stroke="#14532d" strokeWidth="2" />
          <circle cx="20" cy="20" r="11.5" fill={inner} />
          <circle cx="16" cy="16" r="1.4" fill="#166534" />
          <circle cx="24" cy="16" r="1.4" fill="#166534" />
          <circle cx="16" cy="24" r="1.4" fill="#166534" />
          <circle cx="24" cy="24" r="1.4" fill="#166534" />
          <circle cx="20" cy="20" r="1.4" fill="#166534" />
        </svg>
      );
    }

    case 'onion':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Onion">
          <circle cx="20" cy="20" r="14.5" fill="none" stroke="#9333ea" strokeWidth="4" />
          <circle cx="20" cy="20" r="9.5" fill="none" stroke="#e9d5ff" strokeWidth="3" />
          <circle cx="20" cy="20" r="4.5" fill="none" stroke="#c084fc" strokeWidth="2.5" />
        </svg>
      );

    case 'chicken':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Chicken">
          <path
            d="M8 23 C7 14, 15 10, 24 12 C32 13, 35 20, 31 26 C26 31, 12 31, 8 23 Z"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="2"
          />
          <path d="M13 17 L18 23 M20 15 L25 22" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="16" cy="16" rx="3" ry="1.5" fill="#fbbf24" opacity="0.65" />
        </svg>
      );

    case 'sausage':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Sausage">
          <path
            d="M9 26 C11 16, 21 11, 31 14"
            fill="none"
            stroke="#7c2d12"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M9 26 C11 16, 21 11, 31 14"
            fill="none"
            stroke="#b45309"
            strokeWidth="8.5"
            strokeLinecap="round"
          />
          <path
            d="M12 22 C14 17, 20 14, 26 14"
            fill="none"
            stroke="#fdba74"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      );

    case 'bread':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Bread">
          <path
            d="M9 17 C6 11, 13 7, 20 8 C27 7, 34 11, 31 17 L30 31 L10 31 Z"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M12 17 C10 13, 15 11, 20 11.5 C25 11, 30 13, 28 17 L27.5 28.5 L12.5 28.5 Z"
            fill="#fde68a"
          />
        </svg>
      );

    case 'chilli':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Red Chilli">
          <path
            d="M12 12 C18 12, 26 17, 29 29 C21 27, 13 21, 10 15 Z"
            fill="#dc2626"
            stroke="#991b1b"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M10 14 C8 10, 11 7, 14 9" fill="none" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'hotsauce':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Hot Sauce">
          <rect x="13" y="15" width="14" height="18" rx="4" fill="#ea580c" stroke="#9a3412" strokeWidth="2" />
          <rect x="16.5" y="9" width="7" height="6" rx="1.5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
          <circle cx="20" cy="24" r="3.5" fill="#fde047" />
        </svg>
      );

    case 'truffle':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Truffle">
          <path
            d="M9 22 C9 13, 16 10, 22 11 C29 12, 32 18, 30 25 C27 30, 12 30, 9 22 Z"
            fill="#581c87"
            stroke="#3b0764"
            strokeWidth="2"
          />
          <circle cx="17" cy="17" r="2.2" fill="#fde047" />
          <circle cx="24" cy="22" r="1.8" fill="#fde047" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 40 40" className={className} aria-label="Ingredient">
          <circle cx="20" cy="20" r="14" fill="#fbbf24" stroke="#b45309" strokeWidth="2" />
        </svg>
      );
  }
};
