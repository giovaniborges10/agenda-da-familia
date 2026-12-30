# Agenda da família

App web instalável (PWA) para a família organizar eventos, consultas, remédios e compras em um só lugar, com dados ao vivo entre os aparelhos e uso sem internet.

**[Abrir a demonstração](https://giovaniborges10.github.io/agenda-da-familia/)**, sem login e com dados fictícios. O que você mudar fica só no seu navegador.

<p>
  <img src="docs/agenda.png" alt="Agenda do dia no celular" height="400">
  <img src="docs/compras.png" alt="Lista de compras por categoria" height="400">
  <img src="docs/remedios.png" alt="Doses de remédio do dia" height="400">
</p>
<p>
  <img src="docs/mes.png" alt="Calendário do mês no computador" width="720">
</p>

*Imagens com dados fictícios.*

## O que o app faz

- **Agenda e mês:** eventos, compromissos, consultas e exames, com filtro por pessoa e feriados nacionais.
- **Repetição:** semanal, quinzenal, mensal ou anual, com mudança ou exclusão de um só dia ou dali em diante.
- **Médicos:** contato, última e próxima consulta.
- **Remédios:** doses diárias por horário, com registro de quem marcou cada uma.
- **Lista de compras:** separada por dia, com datas que abrem e fecham, categorias na ordem do seu mercado, quantidade e quem adicionou.
- **Lembretes:** alarmes pelo Google Agenda ou por arquivo `.ics`.
- **Família:** login por e-mail ou Google e entrada por código de convite.

## Tecnologias

React 19, TypeScript, Vite, Firebase (Authentication, Firestore e Hosting), Vitest e GitHub Actions.

## Decisões técnicas

- **Acesso garantido no banco.** As regras em `firestore.rules` liberam os dados só para membros da família e validam os campos gravados. Os testes usam o código real do app contra o emulador do Firestore.
- **Repetições calculadas, não gravadas.** Um compromisso semanal é um único registro. As ocorrências são geradas na hora de exibir (`src/repeat.ts`), e as exceções ficam em uma lista de dias pulados.
- **Doses sem duplicidade.** O identificador de cada dose vem do remédio, do dia e do horário. Dois celulares marcando a mesma dose chegam ao mesmo registro.
- **Datas como texto local.** `AAAA-MM-DD` e `HH:MM`, sem fuso, para a consulta das 9h continuar às 9h.
- **Dois armazenamentos, uma interface.** As telas conhecem só o tipo `Store`, com uma versão para o Firebase e outra para o navegador (`src/store/`).

## Rodar no computador

Requer [Node.js](https://nodejs.org) 24 ou mais novo. Na pasta do projeto:

```sh
npm install
npm run dev
```

Abra http://localhost:5173. Sem configurar nada, o app roda em **modo local**: sem login, com os dados só no navegador.

```sh
npm test               # datas, repetição e lembretes
npm run test:firebase  # regras de acesso, no emulador (requer Java 25 ou mais novo)
npm run build          # gera dist/
```

## Usar com o Firebase

1. No [console do Firebase](https://console.firebase.google.com), crie um projeto. O plano gratuito basta.
2. Em **Authentication**, ative **E-mail/senha** e **Google**. Em **Firestore Database**, crie o banco no modo de produção.
3. Registre um app da Web e copie `apiKey` e `projectId` para um arquivo `.env.production`, seguindo o `.env.example`.
4. Publique:

```sh
npx firebase-tools@16 login
npx firebase-tools@16 use --add
npm run deploy
```

## Sobre este repositório

Versão pública de um app em uso pela minha família. A configuração do projeto real e a publicação automática ficam em um repositório privado. O código foi desenvolvido com apoio do Claude Code.
