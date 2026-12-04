import { usePetere } from "./tema";

export default function Petere({ humor = "normal", tamanho = 120, fundoEscuro = false }) {
  const tema = usePetere();
  const corCorpo = fundoEscuro ? tema.claro : tema.corpo;
  const corTufo = fundoEscuro ? tema.claro : tema.tufo;
  const pensando = humor === "pensando";
  const pupilaY = pensando ? 51 : 56;

  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 120 124"
      role="img"
      aria-label={`Petere, humor ${humor}`}
      style={{ overflow: "visible", flex: "none" }}
    >
      <ellipse cx="60" cy="118" rx="36" ry="4" fill="#16301C" opacity="0.14" />
      <g className="petere-flutua">
        {pensando && (
          <g fill={corCorpo}>
            <circle cx="98" cy="18" r="3" />
            <circle cx="106" cy="9" r="4" />
            <circle cx="116" cy="0" r="5" />
          </g>
        )}
        {humor === "uau" && (
          <g stroke={tema.tufo} strokeWidth="3" strokeLinecap="round">
            <path d="M14 20 L8 14" />
            <path d="M10 32 L2 31" />
            <path d="M106 22 L113 16" />
          </g>
        )}

        {/* Corpo de pedra */}
        <rect x="27" y="78" width="27" height="32" rx="8" fill={corCorpo} />
        <rect x="66" y="78" width="27" height="32" rx="8" fill={corCorpo} />
        <rect x="20" y="34" width="80" height="54" rx="12" fill={corCorpo} />
        <rect x="92" y="50" width="13" height="24" rx="6" fill={corCorpo} />
        <rect x="29" y="15" width="46" height="26" rx="8" fill={corCorpo} transform="rotate(-4 52 28)" />
        <rect x="66" y="22" width="24" height="20" rx="6" fill={corCorpo} transform="rotate(6 78 32)" />
        <path d="M33 16 C36 7 46 6 50 12 C54 6 62 8 62 15 Z" fill={corTufo} />
        <g fill={tema.pinta}>
          <circle cx="31" cy="72" r="2.2" />
          <circle cx="86" cy="40" r="1.8" />
          <circle cx="80" cy="80" r="2" />
          <circle cx="44" cy="100" r="1.8" />
        </g>

        {/* Rostos */}
        {(humor === "normal" || pensando) && (
          <g>
            <g className="petere-pisca">
              <ellipse cx="46" cy="55" rx="6" ry="7" fill="#fff" />
              <ellipse cx="74" cy="55" rx="6" ry="7" fill="#fff" />
              <circle cx={pensando ? 48 : 47} cy={pupilaY} r="2.8" fill="#16301C" />
              <circle cx={pensando ? 76 : 75} cy={pupilaY} r="2.8" fill="#16301C" />
            </g>
            <path d="M55 70 Q60 74 65 70" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          </g>
        )}
        {humor === "feliz" && (
          <g stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round">
            <path d="M40 57 Q46 49 52 57" />
            <path d="M68 57 Q74 49 80 57" />
            <path d="M51 68 Q60 77 69 68" />
          </g>
        )}
        {humor === "preocupado" && (
          <g>
            <ellipse cx="46" cy="57" rx="5" ry="5.5" fill="#fff" />
            <ellipse cx="74" cy="57" rx="5" ry="5.5" fill="#fff" />
            <circle cx="46" cy="58" r="2.3" fill="#16301C" />
            <circle cx="74" cy="58" r="2.3" fill="#16301C" />
            <path
              d="M39 46 L51 49 M81 46 L69 49 M53 72 Q56.5 69 60 72 Q63.5 75 67 72"
              stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round"
            />
          </g>
        )}
        {humor === "uau" && (
          <g>
            <ellipse cx="46" cy="54" rx="7.5" ry="8.5" fill="#fff" />
            <ellipse cx="74" cy="54" rx="7.5" ry="8.5" fill="#fff" />
            <circle cx="46" cy="55" r="3.4" fill="#16301C" />
            <circle cx="74" cy="55" r="3.4" fill="#16301C" />
            <ellipse cx="60" cy="72" rx="4" ry="4.6" fill="#fff" />
          </g>
        )}
      </g>
    </svg>
  );
}