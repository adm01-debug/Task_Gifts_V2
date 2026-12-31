"""Le o sugestao.yml: para o teste pedido, devolve o valor de um campo.

O arquivo e uma lista de casos. Cada caso comeca em "- " (na primeira coluna) e
tem os campos esquema, antes (lista), migrations (lista) e teste. Listas voltam
separadas por dois-pontos, igual ao formato aceito pelo ANTES do rodar.sh.

uso: .ler-sugestao.py <arquivo> <nome-do-teste> <campo>
"""
import io
import sys


def ler(arquivo):
    """Devolve a lista de casos: cada caso e uma lista de linhas do bloco."""
    texto = io.open(arquivo, encoding="utf-8").read().replace("\r\n", "\n")
    lista = []
    atual = None
    for bruta in texto.split("\n"):
        if bruta == "" or bruta[0] == "#":
            continue
        if bruta[0] == "-" and len(bruta) > 1 and bruta[1] == " ":
            atual = []
            lista.append(atual)
            atual.append(bruta[2:].strip())
            continue
        if atual is None:
            continue
        atual.append(bruta.strip())
    return lista


def valor(caso, campo):
    """Valor do campo: texto (campo unico) ou nomes ligados por dois-pontos."""
    chave = campo + ":"
    tamanho = len(chave)
    dentro = False
    itens = []
    for s in caso:
        if s == "":
            continue
        if s[0] == "-" and dentro:
            itens.append(s[1:].strip())
            continue
        if s[0] == "-":
            s = s[2:].strip() if len(s) > 2 else ""
            if s == "":
                continue
        if s[:tamanho] == chave:
            unico = s[tamanho:].strip()
            if unico != "":
                return unico
            dentro = True
            continue
        if dentro:
            break
    if not itens:
        return ""
    return ":".join(itens)


def main():
    arquivo = sys.argv[1]
    alvo = sys.argv[2]
    campo = sys.argv[3]
    # quem chama manda so o nome do teste; o yml pode trazer o caminho
    partes = alvo.split("/")
    alvo = partes[len(partes) - 1]
    # o teste do caso mora em supabase/tests; o yml diz o nome dele
    testes = {}
    for caso in ler(arquivo):
        t = valor(caso, "teste")
        if t != "":
            testes[t] = caso
    if alvo in testes:
        v = valor(testes[alvo], campo)
        if v != "":
            print(v)
        return
    for caso in ler(arquivo):
        teste = valor(caso, "teste")
        if "/" in teste:
            partes = teste.split("/")
            teste = partes[len(partes) - 1]
        if teste != "" and teste != alvo:
            continue
        v = valor(caso, campo)
        if v != "":
            print(v)
        return


main()
