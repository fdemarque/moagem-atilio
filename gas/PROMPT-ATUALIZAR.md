# Prompt para o Claude no Chrome — atualizar o Apps Script da planilha

Versão 6 (dez/2026): migração que reativa os clientes. Mudou só o `Codigo` (o `Regras` é colado de novo por segurança).
Publique o Apps Script ANTES de o app com Algodão chegar à Vercel (merge na main): até lá, lançamento de algodão fica pendente no aparelho, recusado pela planilha.
Se o código ainda não estiver na main, troque `main` pelo nome da branch nos links do passo 1.

```text
Tarefa: atualizar o código do Apps Script da planilha "Moagem Atílio — Dados" (minha conta Google pessoal) e publicar na implantação existente, SEM criar implantação nova e SEM mexer nos dados ou na formatação da planilha (as abas são tabelas e devem continuar assim).

1. Abra numa aba nova: https://raw.githubusercontent.com/fdemarque/moagem-atilio/main/gas/Regras.js?v=6
   Confira que o texto contém: 'algodao'
   Se não contiver, recarregue com Ctrl+F5 até conter. Não continue sem isso.
   Clique no texto, Ctrl+A, Ctrl+C.
2. Abra a planilha "Moagem Atílio — Dados" → menu Extensões → Apps Script.
3. No editor, abra o arquivo "Regras". Clique dentro do código, Ctrl+A, Ctrl+V (sempre colar, nunca digitar). Salve com Ctrl+S.
4. Abra numa aba nova: https://raw.githubusercontent.com/fdemarque/moagem-atilio/main/gas/Codigo.js?v=6
   Confira que o texto contém exatamente: VERSAO = '6'
   Se não contiver, recarregue com Ctrl+F5 até conter. Clique no texto, Ctrl+A, Ctrl+C.
5. No editor, abra o arquivo "Codigo". Ctrl+A, Ctrl+V. Salve com Ctrl+S.
6. Confirme: Ctrl+F no "Codigo", procure VERSAO. Deve aparecer VERSAO = '6'. No "Regras", procure algodao: deve aparecer. Se não, volte ao passo 1.
7. Implantar → Gerenciar implantações. Na lista da esquerda, clique em cada item até achar aquele cuja URL do App da Web começa com:
   https://script.google.com/macros/s/AKfycbxlA0277
   Use SOMENTE essa implantação.
8. Com ela selecionada, clique no ícone de lápis (editar). No campo "Versão", abra a lista e escolha "Nova versão". Clique em Implantar.
9. Abra numa aba nova:
   https://script.google.com/macros/s/AKfycbxlA0277UygyAC-J9mQM9jny06lLwTe-iT6ahu8-Yql6FXysH7OuYmCvl895wx6Hwjt6g/exec
   O texto precisa ser exatamente: Moagem Atílio: serviço ativo (versão 6).
   Se aparecer sem "(versão 6)", volte ao passo 7 e confira se editou a implantação certa e escolheu "Nova versão".

Não crie implantação nova, não arquive nada, não altere abas, células, tabelas, acionadores nem propriedades do script. Não execute nenhuma função. Se o Google pedir autorização, pare e me peça para autorizar.
Ao terminar, responda só com o texto exato que apareceu no passo 9.
```

## Migração única de dez/2026: limpar a tela do app

Só depois da versão 5 publicada e com autorização expressa do responsável. Marca todos os clientes e movimentações como apagados (a linha continua na planilha, em cinza; apagar a célula "Apagado em" restaura) e cadastra o cliente Afrânio. Antes salva `Backups/moagem-antes-da-limpeza-AAAA-MM-DD.xlsx`. Uma segunda execução não altera nada.

```text
Tarefa: executar uma única vez a função migracaoLimpezaDez2026 no Apps Script da planilha "Moagem Atílio — Dados".

1. Abra a planilha "Moagem Atílio — Dados" → menu Extensões → Apps Script.
2. Abra o arquivo "Codigo". Na barra de cima, na lista de funções ao lado de "Depurar", escolha migracaoLimpezaDez2026.
3. Clique em Executar uma única vez. Espere o "Registro de execução" terminar.
4. Copie a última linha do registro de execução (começa com um número de clientes, ou com "Migração já aplicada").

Não execute nenhuma outra função, não altere código, células, abas ou implantações. Se o Google pedir autorização, pare e me peça para autorizar.
Ao terminar, responda só com o texto copiado no passo 4.
```

## Migração única de dez/2026 (2): reativar os clientes

Só depois da versão 6 publicada e com autorização expressa do responsável. Devolve ao app os clientes que a limpeza apagou, sem movimentações (elas continuam apagadas; o saldo de cada cliente começa zerado). Exclusões feitas antes da limpeza não voltam. Antes salva `Backups/moagem-antes-de-reativar-clientes-AAAA-MM-DD.xlsx`. Uma segunda execução não altera nada.

```text
Tarefa: executar uma única vez a função migracaoReativarClientesDez2026 no Apps Script da planilha "Moagem Atílio — Dados".

1. Abra a planilha "Moagem Atílio — Dados" → menu Extensões → Apps Script.
2. Abra o arquivo "Codigo". Na barra de cima, na lista de funções ao lado de "Depurar", escolha migracaoReativarClientesDez2026.
3. Clique em Executar uma única vez. Espere o "Registro de execução" terminar.
4. Copie a última linha do registro de execução (começa com um número de clientes, com "Migração já aplicada" ou com "A limpeza").

Não execute nenhuma outra função, não altere código, células, abas ou implantações. Se o Google pedir autorização, pare e me peça para autorizar.
Ao terminar, responda só com o texto copiado no passo 4.
```
