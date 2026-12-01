# Build Your Pizza — Forno di Casa

Configurador interativo de pizzas: o cliente monta cada pizza ingrediente por ingrediente sobre a
mesa de preparo, acompanha o preço em tempo real, monta várias pizzas no mesmo pedido e finaliza
por um checkout **demonstrativo** que abre o WhatsApp da loja com o pedido pronto.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # testes de preço, posicionamento e mensagem do WhatsApp
npm run build      # build de produção em dist/
```

Publicação: cada push na `main` roda os testes, gera o build e publica no GitHub Pages
(`.github/workflows/deploy.yml`).

![Configurador](docs/preview-desktop.jpg)

React 19 + TypeScript + Vite, Zustand (estado/persistência), Canvas 2D (composição da pizza).

## Onde editar

| O quê | Arquivo |
|---|---|
| **Todos os preços** (tamanhos, massas, bordas, molhos, ingredientes) | `src/data/pricing.ts` |
| Nome da pizzaria e WhatsApp | `src/data/store.ts` |
| Ingredientes (porções, limites, tamanho das peças) | `src/data/ingredients.ts` |
| Tamanhos, massas, bordas | `src/data/sizes.ts` |
| Fotografias reais | `public/assets/README.md` + `src/engine/assets/manifest.ts` |

## Arquitetura

```
src/
  data/          catálogos + preços centralizados
  engine/        motor 2D, independente de React
    ingredientPlacement.ts  distribuição natural (best-candidate) dentro do disco comestível
    pizzaComposer.ts        camadas massa → borda → molho → queijo → ingredientes, caches e miniaturas
    canvasRenderer.ts       desenho sob demanda, animações, máscara circular, hit-test p/ reposicionar
    procedural/             placeholders desenhados por código (massa, molhos, 12 ingredientes, aço, kraft)
    assets/                 manifesto de fotos + carregador com fallback
  store/         estado (pizzas, desfazer por pizza, persistência validada no localStorage)
  components/    Header, SaucePanel, ToppingsPanel, PizzaWorkspace, PizzaCanvas, PizzaTabs,
                 PizzaSummary, Cart, Checkout, PaymentSimulation, MobileBar
  utils/         pricing.ts, whatsapp.ts, format.ts
```

## Endereço por CEP

No checkout, o cliente digita o CEP e o endereço é buscado no ViaCEP (com a BrasilAPI de reserva).
Só os campos que faltam ficam abertos (número e complemento; rua e bairro quando o CEP é geral).
Sem CEP, "Não sei meu CEP" abre o formulário completo. Código em `src/utils/cep.ts`.

## Protótipo

Nenhum pagamento real é processado. Pix e cartão são simulações claramente identificadas e não
pedem dados bancários. O pedido só chega à loja quando o cliente toca em **Enviar** no WhatsApp.
