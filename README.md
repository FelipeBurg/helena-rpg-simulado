# Helena RPG & Arena de Memorização — Simulado Gamificado

Aplicação web estática (HTML5 + CSS3 + JavaScript puro) com um **Menu Principal** que reúne:
1. **Jogo Principal — Helena vs. Claudião (RPG de Batalha por Turnos)** carregado via `questoes.json`.
2. **Arena de Memorização — Gestão de Processos e Indicadores** carregada via `mini-games.json`, com 4 mini-games + Modo Maratona + Baralho de Erros persistido em `localStorage`.

## Como Executar

### Opção 1: Servidor HTTP local (recomendado)
Na pasta do projeto, execute:

```bash
python -m http.server 8080
```

Depois abra `http://localhost:8080` no navegador.

### Opção 2: Abertura direta (`file://`)
Caso abra `index.html` diretamente sem servidor local, o navegador pode bloquear o carregamento automático dos arquivos JSON. Nesse caso, a aplicação ativa um **fallback embutido de demonstração**. Para carregar automaticamente `questoes.json` e `mini-games.json`, execute a aplicação por um servidor HTTP local (Opção 1).

## Arquivos de Conteúdo
- **`questoes.json`**: questões do Simulado RPG (`multipla_escolha`, `afirmativas`, `vf_sequencia`), módulos, guardiões e falas do chefe final Claudião.
- **`mini-games.json`**: itens dos 4 mini-games (`lacuna`, `verdadeiro_falso`, `match`, `classificacao`) organizados por área (`area_1`, `area_2`).
