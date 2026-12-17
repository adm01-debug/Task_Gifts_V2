import { describe, expect, it, vi } from "vitest";

const { __testing } = await import("@/components/lms/ModuleViewer");
const { idDoYoutube } = __testing;

describe("id de vídeo do YouTube", () => {
  it("aceita as formas legítimas", () => {
    expect(idDoYoutube("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(idDoYoutube("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(idDoYoutube("https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30")).toBe("dQw4w9WgXcQ");
    expect(idDoYoutube("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  it("recusa domínio que apenas contém 'youtube.com' (era o teste antigo)", () => {
    expect(idDoYoutube("https://site-qualquer.com/?x=youtube.com&v=dQw4w9WgXcQ")).toBeNull();
    expect(idDoYoutube("https://youtube.com.atacante.net/watch?v=dQw4w9WgXcQ")).toBeNull();
  });

  it("recusa id fora do formato, inclusive tentativa de injetar parâmetro ou caminho", () => {
    expect(idDoYoutube("https://www.youtube.com/watch?v=abc")).toBeNull();
    expect(idDoYoutube("https://www.youtube.com/watch?v=dQw4w9WgXcQ%3Fautoplay%3D1")).toBeNull();
    expect(idDoYoutube("https://youtu.be/../../algo")).toBeNull();
  });

  it("não quebra com URL inválida (antes, new URL lançava e derrubava o viewer)", () => {
    expect(idDoYoutube("isto não é url")).toBeNull();
    expect(idDoYoutube("")).toBeNull();
    expect(idDoYoutube("javascript:alert(1)//youtube.com")).toBeNull();
  });
});
