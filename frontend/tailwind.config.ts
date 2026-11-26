import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bone: '#edeae4',
        stone: '#c9c7c4',
        ink: '#28282a',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '0px',
      },
      spacing: {
        '6px': '6px',
        '10px': '10px',
        '20px': '20px',
        '27px': '27px',
        '80px': '80px',
      },
    },
  },
  plugins: [],
};

export default config;

