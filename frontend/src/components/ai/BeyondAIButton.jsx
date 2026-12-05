import React from "react";

const BeyondAIButton = ({ onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Beyond AI Assistant"
      title="Beyond AI"
      className="fixed bottom-7 right-7 z-10000
        flex h-[88px] w-[88px] items-center justify-center
        border-0 bg-transparent cursor-pointer
        transition-transform duration-300 hover:scale-110
        active:scale-95
        max-sm:bottom-5 max-sm:right-4
        max-sm:h-[72px] max-sm:w-[72px]"
      style={{
        animation: "beyondFloat 3s ease-in-out infinite",
      }}
    >
      {/* Glow Effect */}
      <span
        className="absolute inset-3 rounded-full bg-black/15 blur-xl"
        style={{
          animation: "beyondPulse 2.5s ease-in-out infinite",
        }}
      />

      {/* Chatbot Icon */}
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full overflow-visible"
        style={{
          animation: "beyondTilt 5s ease-in-out infinite",
        }}
      >
        {/* Horizontal Extensions */}
        <rect
          x="3"
          y="34"
          width="94"
          height="25"
          rx="12"
          fill="black"
        />

        {/* Main Chat Bubble */}
        <circle
          cx="50"
          cy="40"
          r="31"
          fill="white"
          stroke="black"
          strokeWidth="7"
        />

        {/* Animated Chat Dots */}
        <g fill="black">
          {[32, 46.5, 61].map((x, index) => (
            <rect
              key={index}
              x={x}
              y="37"
              width="7"
              height="7"
              style={{
                animation: `beyondDots 1.5s ease-in-out ${
                  index * 0.2
                }s infinite`,
              }}
            />
          ))}
        </g>

        {/* Curved Chat Tail */}
        <path
          d="M70 64 C67 74 62 79 54 81 C47 83 47 92 53 95 C61 99 70 93 69 85 C69 78 73 72 78 67 Z"
          fill="black"
        />
      </svg>

      {/* Animation Keyframes */}
      <style>{`
        @keyframes beyondFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }

        @keyframes beyondTilt {
          0%, 100% { rotate: 0deg; }
          50% { rotate: 3deg; }
        }

        @keyframes beyondPulse {
          0%, 100% {
            opacity: 0.25;
            transform: scale(0.9);
          }
          50% {
            opacity: 0.7;
            transform: scale(1.2);
          }
        }

        @keyframes beyondDots {
          0%, 100% {
            opacity: 0.4;
            transform: translateY(0);
          }
          50% {
            opacity: 1;
            transform: translateY(-3px);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          * {
            animation: none !important;
          }
        }
      `}</style>
    </button>
  );
};

export default BeyondAIButton;
