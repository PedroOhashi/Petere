import { createContext, useContext } from "react";

// Cada tema tem as cores do mascote e as cores do site (variáveis de CSS)
export const TEMAS = {
  musgo: {
    rotulo: "Musgo",
    mascote: { corpo: "#1F3D24", tufo: "#A6E37F", claro: "#3B6B3F", pinta: "#3C6B45" },
    site: {
      escuro: "#16301C", destaque: "#A6E37F", superficie: "#DDF2CE", fundo: "#F3F8EE",
      vivo: "#7DCB55", suave: "#38523D", borda: "#DCE8D3", "campo-borda": "#C9DDBB",
      pontos: "#B4E096", selo: "#E2F4D5", "destaque-texto": "#2F6B2A", meta: "#4A6450",
      "campo-fundo": "#FBFDF9", "no-escuro": "#E9F9DD", "no-escuro-suave": "#C7DFC0",
    },
  },
  pitanga: {
    rotulo: "Pitanga",
    mascote: { corpo: "#5A1D18", tufo: "#FF9B8A", claro: "#8C3A30", pinta: "#7A2E26" },
    site: {
      escuro: "#3A1414", destaque: "#FF9B8A", superficie: "#FCDAD3", fundo: "#FDF4F2",
      vivo: "#E8604A", suave: "#5E3530", borda: "#F0D8D3", "campo-borda": "#EBC3BB",
      pontos: "#F5B3A6", selo: "#FBE1DB", "destaque-texto": "#A3301F", meta: "#6E4A44",
      "campo-fundo": "#FFFBFA", "no-escuro": "#FFE9E4", "no-escuro-suave": "#F2C4BB",
    },
  },
  oceano: {
    rotulo: "Oceano",
    mascote: { corpo: "#1E3A5F", tufo: "#8FD3F4", claro: "#34628F", pinta: "#3A5E85" },
    site: {
      escuro: "#102A43", destaque: "#8FD3F4", superficie: "#D6EEFA", fundo: "#F1F8FC",
      vivo: "#3BA4D8", suave: "#34506A", borda: "#D3E4EF", "campo-borda": "#BDD6E6",
      pontos: "#A6D6EE", selo: "#DDF0FA", "destaque-texto": "#1F5F8B", meta: "#46607A",
      "campo-fundo": "#FAFDFF", "no-escuro": "#E4F4FC", "no-escuro-suave": "#B9D6E8",
    },
  },
  ametista: {
    rotulo: "Ametista",
    mascote: { corpo: "#3B2A5A", tufo: "#CDB0F5", claro: "#5E4890", pinta: "#5A4880" },
    site: {
      escuro: "#2A1A40", destaque: "#CDB0F5", superficie: "#EBDDFB", fundo: "#F7F2FD",
      vivo: "#9B6FE0", suave: "#4E3C68", borda: "#E3D7F2", "campo-borda": "#D3C2EA",
      pontos: "#D9C3F5", selo: "#EEE3FB", "destaque-texto": "#6A3FB0", meta: "#5C4C74",
      "campo-fundo": "#FDFBFF", "no-escuro": "#F1E8FD", "no-escuro-suave": "#D2C1EC",
    },
  },
  ipe: {
    rotulo: "Ipê",
    mascote: { corpo: "#4F4011", tufo: "#F4C430", claro: "#7D6A22", pinta: "#6E5E24" },
    site: {
      escuro: "#3A2E05", destaque: "#F4C430", superficie: "#FBEBB5", fundo: "#FDF9EC",
      vivo: "#D9A514", suave: "#5C4E22", borda: "#EFE4C2", "campo-borda": "#E6D79F",
      pontos: "#F2D774", selo: "#FBEFC4", "destaque-texto": "#7A5D00", meta: "#6A5C34",
      "campo-fundo": "#FFFDF6", "no-escuro": "#FFF4CC", "no-escuro-suave": "#E9D9A0",
    },
  },
  grafite: {
    rotulo: "Grafite",
    mascote: { corpo: "#2A2E33", tufo: "#E3E6E9", claro: "#4C535B", pinta: "#4A5058" },
    site: {
      escuro: "#1F2328", destaque: "#D5DBE1", superficie: "#E7EBEF", fundo: "#F5F6F8",
      vivo: "#8A96A3", suave: "#444C55", borda: "#DEE2E6", "campo-borda": "#CBD1D7",
      pontos: "#CBD2D9", selo: "#E9ECEF", "destaque-texto": "#3E4A57", meta: "#56606B",
      "campo-fundo": "#FCFDFD", "no-escuro": "#EEF1F4", "no-escuro-suave": "#C3CAD1",
    },
  },
};

// Troca o valor das variáveis de CSS → o site inteiro muda de cor
export function aplicarTema(chave) {
  const tema = TEMAS[chave] || TEMAS.musgo;
  for (const [nome, valor] of Object.entries(tema.site)) {
    document.documentElement.style.setProperty(`--${nome}`, valor);
  }
}

// "Contexto": deixa o nome e as cores do mascote disponíveis para qualquer componente
export const PetereContexto = createContext(TEMAS.musgo.mascote);

export function usePetere() {
  return useContext(PetereContexto);
}