# SHEREX Web 0.2

Projeto web pronto para build e hospedagem estática na Vercel.

## Rodar localmente
1. Instale Node.js.
2. Na pasta do projeto execute `npm install`.
3. Execute `npm run dev`.
4. Abra o endereço local indicado pelo Vite.

## Publicar na Vercel
- Importe o repositório GitHub na Vercel.
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: `npm install`

## Controles
Celular: joystick à esquerda; arrastar no lado direito para olhar; botões correr, pular e atirar.
PC: WASD; mouse para olhar; Shift correr; Espaço pular; F atirar.

## Limitações honestas
Esta build é um protótipo 3D local com bots de treino. Ainda não contém multiplayer real, lobby de salas, autenticação, inventário persistente, loja ou matchmaking. Para jogar juntos será necessário adicionar um serviço de rede/servidor e configuração de backend; hospedagem estática Vercel sozinha não mantém partidas multiplayer.
