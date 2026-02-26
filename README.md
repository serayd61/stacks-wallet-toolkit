# Stacks Wallet Toolkit

A comprehensive wallet management toolkit for the Stacks blockchain built with Next.js, TypeScript, and Tailwind CSS.

## Features

### Wallet Management
- Connect/disconnect wallet via `@stacks/connect`
- Authenticate with `showConnect` and `authenticate`
- Session management with `AppConfig` and `UserSession`
- Multi-network support (Mainnet, Testnet, Devnet)
- Address derivation, balance fetching, nonce tracking

### Transaction Building
- STX token transfers (`makeSTXTokenTransfer`, `makeUnsignedSTXTokenTransfer`)
- Contract calls (`makeContractCall`, `makeUnsignedContractCall`)
- Contract deployments (`makeContractDeploy`, `makeUnsignedContractDeploy`)
- Sponsored transactions (`sponsorTransaction`)
- Fee estimation (`estimateTransfer`, `estimateContractFunctionCall`)
- Transaction broadcasting (`broadcastTransaction`)
- Nonce management (`getNonce`)

### Post Conditions
- Standard STX post conditions (`makeStandardSTXPostCondition`)
- Contract STX post conditions (`makeContractSTXPostCondition`)
- Standard fungible post conditions (`makeStandardFungiblePostCondition`)
- Contract fungible post conditions (`makeContractFungiblePostCondition`)
- Standard non-fungible post conditions (`makeStandardNonFungiblePostCondition`)
- Contract non-fungible post conditions (`makeContractNonFungiblePostCondition`)
- Asset info creation (`createAssetInfo`)
- Post condition serialization/deserialization

### Clarity Values
- All Clarity types: `uintCV`, `intCV`, `bufferCV`, `stringAsciiCV`, `stringUtf8CV`, `principalCV`, `contractPrincipalCV`, `standardPrincipalCV`, `trueCV`, `falseCV`, `noneCV`, `someCV`, `listCV`, `tupleCV`, `responseOkCV`, `responseErrorCV`
- Serialization: `cvToJSON`, `cvToString`, `cvToHex`, `cvToValue`, `serializeCV`, `deserializeCV`, `hexToCV`

### Contract Interaction
- Read-only calls (`callReadOnlyFunction`, `fetchCallReadOnlyFunction`)
- ABI fetching and validation (`validateContractCall`)
- Contract source viewing
- Complex value building with nested tuples, lists, and optionals

### Message Signing
- Plain message signing (`openSignatureRequestPopup`)
- Structured data signing (`openStructuredDataSignatureRequestPopup`)

### Encryption
- Content encryption (`encryptContent`)
- Content decryption (`decryptContent`)
- Key generation (`makeECPrivateKey`, `getPublicKeyFromPrivate`, `publicKeyToAddress`)

### Authentication
- Auth request creation (`makeAuthRequest`)
- Auth verification (`verifyAuthRequest`, `verifyAuthResponse`)
- Token validation (`isExpirationDateValid`, `isIssuanceDateValid`, `doPublicKeysMatchIssuer`, `doSignaturesMatchPublicKeys`, `isManifestUriValid`, `isRedirectUriValid`)

### Profile Management
- Profile creation and extraction (`Profile`, `extractProfile`)
- Zone file creation (`makeProfileZoneFile`)
- Profile lookup (`lookupProfile`)
- Profile signing and verification (`signProfileToken`, `wrapProfileToken`, `verifyProfileToken`)

### Stacking
- Stacking client (`StackingClient`)
- Stacking status and eligibility
- Cycle information
- Reward tracking
- Delegation info
- PoX contract queries
- Extended balance information

## SDK Packages Used

- `@stacks/connect` - Wallet connection and UI popups
- `@stacks/transactions` - Transaction building, signing, broadcasting
- `@stacks/network` - Network configuration (Mainnet, Testnet, Devnet)
- `@stacks/encryption` - Content encryption/decryption, key management
- `@stacks/auth` - Authentication requests and verification
- `@stacks/profile` - User profile management
- `@stacks/common` - Common utilities, constants, byte operations
- `@stacks/stacking` - PoX stacking operations

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to access the toolkit.

## Project Structure

```
stacks-wallet-toolkit/
  app/
    layout.tsx        - Root layout with metadata
    page.tsx          - Main page with tab navigation
  components/
    WalletDashboard.tsx    - Wallet connect, send STX, sign, encrypt
    TransactionSigner.tsx  - Build, sign, broadcast transactions
    ContractExplorer.tsx   - Read-only calls, ABI explorer
    StackingInfo.tsx        - Stacking status, cycles, rewards
  lib/
    wallet-provider.ts     - Wallet connection & session management
    transaction-builder.ts - Transaction construction & post conditions
    stacking-service.ts    - Stacking client & PoX queries
```

## License

MIT
