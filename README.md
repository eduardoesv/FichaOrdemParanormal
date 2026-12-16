# Ficha Ordem Paranormal RPG

Sistema web de fichas para **Ordem Paranormal RPG 1.3** + **Sobrevivendo ao Horror**, com login Google (Firebase Auth), sincronização em nuvem (Firestore), rolador de dados integrado e catálogo completo extraído dos livros oficiais.

## Catálogo incluso

- **45 Origens** (Ordem 1.3 + Sobrevivendo ao Horror)
- **4 Classes e 27 Trilhas** (Combatente, Especialista, Ocultista e Sobrevivente)
- **180 Habilidades & Poderes** (Origem, Classe, Trilhas, Gerais e Paranormais)
- **98 Rituais** com **83 símbolos PNG oficiais** e rolagens Normal / Discente / Verdadeiro
- **134 Armas, Munições, Proteções, Equipamentos Gerais e Itens Amaldiçoados**
- **114 Modificações e Maldições**

## Configurar Firebase (Auth + Firestore)

1. Ative **Authentication → Google** e adicione o domínio da Vercel em **Domínios autorizados**.
2. Ative **Cloud Firestore** e publique estas regras:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /agents/{agentId} {
      allow read: if true;
      allow create: if request.auth != null
        && request.resource.data.ownerUid == request.auth.uid;
      allow update, delete: if request.auth != null
        && resource.data.ownerUid == request.auth.uid;
    }
  }
}
```

3. Preencha as 6 variáveis `VITE_FIREBASE_*` (veja `.env.example`) na Vercel ou em `.env.local`.
