---
title: Beyond AWS Cognito: Building Self-Hosted Authentication with Better Auth
summary: Moving sign-in into your own NestJS application and database, linking the accounts people already have, and taking over the security work the provider used to do.
category: Architecture
tags: NestJS, TypeScript, Security, Migration, PostgreSQL
editorial: 2026-09-20
published: 2026-12-27
status: published
---

Replacing an identity provider looks like a small project. There is a sign-in page, a few calls to an SDK and a check on every request. The library that takes over does most of that in an afternoon. The rest of the time goes to a question that no library can answer: how does an existing customer, with years of work in the product, end up in the same account after the switch?

At Minvo, a colleague and I replaced AWS Cognito with [Better Auth](https://better-auth.com/), which runs inside our own backend. I wrote the first version: the configuration, the NestJS integration, the linking of existing accounts, and later the sign-in without a password. Colleagues have extended it since.

This article explains how I would approach such a move, with code that was written and tested for it. It is not a description of Minvo's configuration, and it leaves out our settings on purpose. It was checked against Better Auth 1.7. Libraries in this area change quickly, so compare it with the current documentation before you use any of it.

## What you hand over, and what you take back

A managed provider such as Cognito stores users and passwords, signs tokens, sends codes, talks to Google and Apple, limits attempts, and has a team that watches for attacks. The application receives a token and trusts it.

With a library in your own application, the same work happens in your process and your database.

| | Managed provider | In the application |
| --- | --- | --- |
| User records | Their store, reached through an API | Tables beside your own |
| Sign-in flow | Their pages, or their SDK | Your pages and routes |
| Changes to the flow | What their settings allow | Anything you can write and defend |
| Cost | Usually per active user | Your servers, and your time |
| Patching and attacks | Mostly theirs | Yours |
| When it is down | Nobody can sign in, product may work | Same fate as the product |

Price alone is a weak reason. The good reasons are about fit. Users who live in another system have to be kept in step with your own tables, and every feature that touches sign-in passes through somebody else's options. If you already have a backend and a database that must be secure and available, users are one more table in them.

The bad reason is that it looks easy. The last two rows of the table are the real price.

## Sessions or tokens

This decision shapes everything after it, so take it first.

Cognito gives the client [signed tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html). Any service can check one without asking anybody, because the signature and the expiry are inside. That independence is also the weakness. A token that has been revoked still looks valid to every library that checks only the signature and the date. Until it expires, "sign out everywhere" is a wish.

A database session works the other way round. The browser holds a random value that means nothing by itself. The server looks it up on each request, and deleting the row ends the session.

| | Signed token | Database session |
| --- | --- | --- |
| Check | No lookup | One query per request |
| Sign out, block, revoke | At expiry, or with an extra list | At the next request |
| Several separate services | Natural | They need the database, or a call |
| If the store is down | Requests still pass | Nobody is signed in |

For a web application with one backend, I would choose sessions. The query is cheap next to everything else the request does, and the answer to "is this person still allowed in?" is always current. Tokens earn their place when services that do not share a database have to verify a user. Better Auth has a [JWT plugin](https://better-auth.com/docs/plugins/jwt) for that case, and its documentation says that it is not meant to replace the session.

The library can also keep a copy of the session in a signed cookie to save the query. It is a good option with a catch: a revoked session stays alive on that browser until the copy expires. Choose the number of minutes knowingly.

## The shape of the new system

```flow
During the transition, both kinds of credential lead to one person.
Browser: Session cookie | Old access token
Check: !Database session | !Old token, until a fixed date
Resolve: !One internal person id
Application: Modules that never see how somebody signed in
Data: Auth tables | People table, ids unchanged
```

The third line is the one to protect. The application should know a person by an id of its own, never by the id of a provider. If your tables point at the provider's user id today, introducing your own id is the first step of the migration. It can be released long before anything else, and it is the step that makes the next change of provider easy.

## Setting up Better Auth

```ts
type Config = {
  baseURL: string
  secret: string
  webOrigin: string
  google: { clientId: string; clientSecret: string }
}

export const createAuth = (
  db: Pool,
  config: Config,
  sendCode: (email: string, code: string) => Promise<void>,
) =>
  betterAuth({
    baseURL: config.baseURL,
    secret: config.secret,
    trustedOrigins: [config.webOrigin],
    database: db,
    socialProviders: { google: config.google },
    session: {
      expiresIn: 7 * 24 * 60 * 60,
      updateAge: 24 * 60 * 60,
      // No cookieCache: a revoked session should stop working at the next request.
    },
    // The default store is the memory of one process, and we run several.
    rateLimit: { enabled: true, storage: 'database' },
    // Our proxy sets this header and discards whatever a client sent in it.
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    plugins: [
      emailOTP({
        expiresIn: 10 * 60,
        allowedAttempts: 3,
        storeOTP: 'hashed', // The default is plain text.
        sendVerificationOTP: ({ email, otp }) => sendCode(email, otp),
      }),
    ],
    databaseHooks: {
      session: {
        create: {
          // Before, not after: if this throws, there is no session and no cookie.
          before: async (session, context) => {
            const user = await context?.context.internalAdapter.findUserById(session.userId)
            try {
              if (!user) throw new Error('The user does not exist')
              await linkPerson(db, user)
            } catch (error) {
              console.error('Sign-in stopped', session.userId, error)
              throw new APIError('FORBIDDEN', { message: 'Please contact support to sign in.' })
            }
          },
        },
      },
    },
  })
```

This excerpt has fewer options than it has decisions. Some of them are easy to miss.

**The code is stored as a hash.** By default, the [email code plugin](https://better-auth.com/docs/plugins/email-otp) stores codes as plain text. Anyone who can read the table could then sign in as somebody else for a few minutes. A hash does not make six digits strong, because all of them can be tried quickly. It works together with a short lifetime and few attempts, and not instead of them.

**The attempts are counted in the database.** The default store is memory. With several processes, each has its own count, and every release starts again from zero.

**The client address comes from the proxy.** Limits per address are worthless if a client can choose the address. The proxy has to overwrite the header, not add to it, and the application must not be reachable without the proxy.

**There is no password.** Not storing passwords removes a whole class of problems, but it moves the trust to the inbox. Whoever controls the email account controls the product account. That is also true of most password resets, so it is less of a change than it seems.

### Mounting it in NestJS

Better Auth handles its own routes and reads the raw request body. NestJS parses bodies before anything else sees them. The order therefore matters:

```ts
const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, logger: ['error'] })
// Better Auth reads the raw request, so it comes before any body parser.
app.use('/api/auth', toNodeHandler(auth))
app.useBodyParser('json')
```

There is a [community package](https://github.com/ThallesP/nestjs-better-auth) that adds decorators and a global guard. For a new project I would look at it first. During a migration, two kinds of credential have to be accepted, and a guard of your own is easier to follow.

## Signing in with a provider, and with a code

"Sign in with Google" is OpenID Connect on top of OAuth. The provider confirms who the person is and sends the browser back. Better Auth handles the exchange, including the `state` value and PKCE, which protect against a response that was started or intercepted by somebody else. Your part is smaller, and still easy to get wrong:

- Register the exact callback addresses, for each environment, before the switch. The provider refuses unknown ones.
- Use separate credentials for production and for everything else.
- Ask only for the profile and the email address. Access to calendars or channels is a different permission, for a different moment.

Email codes need less explanation and more suspicion. The endpoint that sends them is public, and it sends email to any address a stranger types. Limit it per client address and per email address, keep the lifetime short and the number of attempts small, and answer in the same way whether or not the account exists. Expect that a mail server delivers late or not at all, and give people a second way in.

One detail deserves a warning. Better Auth's limits apply to requests that arrive over HTTP. A call from your own code through `auth.api` is [not limited](https://better-auth.com/docs/concepts/rate-limit). If you put your own endpoint in front of it, that endpoint needs its own limit. In the tests for this article, the fourth request over HTTP was refused, and five direct calls right after it all went through.

## Linking the people you already have

The old system knows people by its own id. The new one creates its own users. Your data belongs to neither. Somewhere, the three have to meet.

There are two ways to do it. You can **import** all users before the switch, which gives you one clean moment and moves many accounts that will never be used again. Or you can link each person **just in time**, when they next sign in. Just in time needs no big moment, handles people who sign up while you are working, and leaves old accounts alone. It also means that the linking code runs in production for a long time, on the most sensitive path you have.

If people had passwords, find out early what you can take with you. Many providers do not give out password hashes. That is one more argument for codes and Google: neither needs anything from the old system except a verified email address.

I prefer linking just in time, with a small amount of database structure:

```sql
-- "people" is the product's own table. Every other table already points at people.id.
alter table people add column auth_user_id text unique references "user" (id);
create unique index people_email on people (lower(email));
```

```ts
/** The person behind a sign-in. Links an old account once, or creates a new one.
 *  Throws when the two identities do not clearly belong together. */
export async function linkPerson(db: Pool, user: VerifiedUser): Promise<string> {
  if (!user.emailVerified) throw new Error('Refusing to link an unverified address')

  const find = () =>
    db.query<{ id: string }>('select id from people where auth_user_id = $1', [user.id])
  const known = await find()
  if (known.rows[0]) return known.rows[0].id

  // Only the sign-in column changes. The id stays, so everything that points at it does too.
  const linked = await db.query<{ id: string }>(
    `update people set auth_user_id = $1
     where lower(email) = lower($2) and auth_user_id is null and email_verified
     returning id`,
    [user.id, user.email],
  )
  if (linked.rows[0]) return linked.rows[0].id

  const created = await db.query<{ id: string }>(
    `insert into people (email, email_verified, name, auth_user_id) values ($1, true, $2, $3)
     on conflict do nothing
     returning id`,
    [user.email, user.name, user.id],
  )
  if (created.rows[0]) return created.rows[0].id

  // Either a second request linked the same user a moment ago, or the address
  // belongs to an account that must not be handed over automatically.
  const raced = await find()
  if (raced.rows[0]) return raced.rows[0].id
  throw new Error(`Identity conflict for auth user ${user.id}`)
}
```

This is the function I would review most carefully, because an error here does not lock somebody out. It lets somebody in. An email address is the only thing the two systems have in common, and it proves something only if it was verified **on both sides**.

Suppose the old system allowed accounts with unconfirmed addresses. Somebody could have registered years ago with an address that is not theirs. If the real owner signs in today and is linked without a check, both now share an account. So the update asks for `email_verified` on the old row, and everything unclear ends in an error and a conversation with support, not in a guess.

Three more properties are deliberate:

- **The person's id never changes.** Only one column is filled in. Nothing that points at the person has to move, and undoing a link means clearing one value.
- **It is safe to run twice, and at the same time.** Two tabs that finish signing in together must not create two people. The conditions are inside the statements, and the unique indexes have the last word.
- **It never replaces an existing link.** An address that already belongs to another sign-in is a conflict, even if the address matches.

Where it runs matters as much. In the configuration above, it is called **before** the session is created. If linking fails, there is no session and no cookie. Run it afterwards, and a failure leaves somebody signed in without an account, or worse, with a new empty one while the old one still holds their work. One leftover remains: the library has already created its own user record by then, so a refused sign-in leaves a record without a person. Expect those when you count users.

### Linking inside the library

There is a second kind of linking, between sign-in methods. A person uses a code today and Google tomorrow, with the same address. Better Auth connects the two when the provider confirms the address. The option [`trustedProviders`](https://better-auth.com/docs/concepts/users-accounts#account-linking) skips that confirmation. Add a provider there only if you are certain that it never reports an address its user has not proved. Otherwise, the list is a way to take over accounts. If in doubt, turn automatic linking off and let people connect a second method while signed in.

## Accepting both systems for a while

On the day of the switch, many browsers still hold tokens from the old provider. You can sign everybody out, which is simple and honest, and sometimes right. Or the backend accepts both for a limited time:

```ts
/** Accepts access tokens from the old Cognito user pool until a fixed date. */
export function legacyTokens(
  db: Pool,
  { issuer, clientId, acceptUntil }: LegacyConfig,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)),
) {
  return async (authorization?: string): Promise<string | undefined> => {
    const token = /^Bearer (\S+)$/.exec(authorization ?? '')?.[1]
    if (!token || new Date() >= acceptUntil) return
    try {
      const { payload } = await jwtVerify(token, keys, { issuer, algorithms: ['RS256'] })
      // Cognito access tokens name the app in client_id and have no "aud".
      if (payload.token_use !== 'access' || payload.client_id !== clientId) return
      const { rows } = await db.query<{ id: string }>(
        'select id from people where cognito_sub = $1',
        [payload.sub],
      )
      return rows[0]?.id
    } catch {
      return // Expired, forged or from somewhere else. All mean "not signed in".
    }
  }
}
```

Checking the signature is not enough. A user pool signs tokens for all of its applications, and it issues ID tokens and access tokens with the same keys. Amazon's documentation lists the claims that have to be checked, and an access token names the application in `client_id`, where other systems use `aud`.

The date is part of the code. A transition without an end leaves you with two sign-in systems to defend, and the old one is the one nobody looks at. The date should also not lie further away than necessary, because these tokens keep the weakness from the beginning: they cannot be revoked here.

The guard then turns either credential into a person:

```ts
async canActivate(context: ExecutionContext) {
  const request = context.switchToHttp().getRequest<SignedInRequest>()
  const session = await this.auth.api.getSession({ headers: fromNodeHeaders(request.headers) })

  if (session) {
    // Better Auth checks the origin on its own routes. These routes are ours.
    if (!SAFE.has(request.method)) {
      const { origin } = request.headers
      const trusted = origin && (await this.auth.$context).isTrustedOrigin(origin)
      if (!trusted) throw new ForbiddenException()
    }
    const { rows } = await this.db.query<{ id: string }>(
      'select id from people where auth_user_id = $1',
      [session.user.id],
    )
    if (rows[0]) request.personId = rows[0].id
  } else {
    const personId = await this.legacyPerson(request.headers.authorization)
    if (personId) request.personId = personId
  }

  if (!request.personId) throw new UnauthorizedException()
  return true
}
```

The middle part is there because cookies are sent by the browser on its own, also when another site starts the request. Better Auth checks the origin on its own routes, and these routes are yours. `SameSite=Lax` already stops the common cases, and it is wise not to depend on one defence. Old tokens do not need the check, since a browser never adds an `Authorization` header by itself. If native apps or other servers use the same routes, they send no `Origin`, and they need a different way in.

Behind the guard, no module knows which system was used. The day you remove the old one, you delete one file and a few lines.

## Cookies, expiry and revocation

A session is worth exactly as much as its cookie. Look at the real one in the browser, not at the configuration. It should be `HttpOnly`, so that scripts cannot read it, `Secure`, so that it never travels without encryption, and `SameSite=Lax` or stricter. Do not widen it to the whole domain unless several subdomains really need it, because every one of them can then receive it.

Better Auth sets `Secure` when its base address uses https. An application behind a proxy may believe that it is running on http, so set the address explicitly.

A session in this configuration lasts seven days and is extended when it is used. There is a trap here that is easy to miss without a test. When the guard asks for the session, the library extends the row in the database, but the guard does not pass a new cookie on to the browser. The cookie still expires seven days after signing in, even for somebody who works in the product every day. The browser needs a request to the library's own session route now and then, which its client normally makes when the application loads. Check that yours does.

Then use what sessions are good at. End the others when somebody changes how they sign in. Offer a list of active sessions. Give support a way to end all sessions of a person, and try it before you need it. In the tests, a deleted session was refused at the next request.

## Testing the move

The successful sign-in is the least interesting case. The list that matters looks like this:

| Case | Expected |
| --- | --- |
| Old account, address written with other capitals | Same person, same id |
| Old account with an address that was never verified | No session, no cookie, no link |
| Fifteen simultaneous first sign-ins | One person |
| Second identity with an address already linked | Refused |
| Correct code after three wrong ones | Refused |
| A code used twice, or after it expired | Refused |
| Cookie changed by one part | Refused |
| Request with a cookie from a foreign site | Refused |
| Old token: wrong type, wrong application, wrong issuer, expired, other key | Refused, each one |
| Old token after the end date | Refused |

All of these were run against real HTTP routes or a real PostgreSQL database. Mocks would have hidden the interesting ones, since they depend on unique indexes, on the order of hooks and on what the library really sends.

Then test with your own data before anybody signs in. Count the accounts that share an address when capitals are ignored. Count those without a verified address, and those with none at all. The unique index will refuse to be created if there are duplicates, and it is better to learn that months before the switch. Each group needs a decision, and those decisions are most of the project.

## Rolling out, and going back

1. **Add, and change nothing.** New tables, one new column, routes that nobody uses yet.
2. **Release the guard that accepts both.** All requests still arrive with old tokens. If something is slow or wrong, you see it here.
3. **Let the team use the new sign-in,** then a small share of customers. Compare failed sign-ins, conflicts and support messages, not only errors.
4. **Switch the sign-in page for everybody.** The old tokens fade out by themselves.
5. **Stop accepting old tokens** on the date you set.
6. **Turn off the old provider** some weeks later, after an export that somebody has checked.

Decide in advance what going back means. Until step 4, it is a switch. After it, there are people who have only ever existed in the new system. Send everybody back to the old provider, and those people cannot sign in. So the way back from there is not the old provider. It is a corrected new system, with the old one still accepted for those who hold a token. Say this to everyone involved before the day, because "we can always roll back" stops being true at an exact point.

This order has much in common with moving any other service, and I describe that method in [Migrating Five Python Microservices into a NestJS Monorepo](/writing/migrating-python-microservices-to-nestjs). The difference is that a mistake in a list is visible to one customer. A mistake here may show that customer somebody else's list.

## What is yours from now on

With the provider gone, somebody on the team has to own this:

- **Updates.** Follow the library's security releases, and be able to ship one the same day.
- **The secret** that signs cookies. Keep it out of the code, use a different one in each environment, and know how to change it.
- **Email delivery.** If codes do not arrive, nobody can sign in. It is now part of your availability.
- **Abuse.** Watch the number of codes sent, failed attempts and new accounts, and alert on sudden changes.
- **Logs.** Record who signed in, when and how. Never record codes, cookies or tokens.
- **Backups.** They now contain identities and live sessions. Treat them so, and end all sessions after restoring one.
- **Recovery.** People lose access to their inbox. Decide how support verifies them, because that conversation is a way in as well.
- **Outside eyes.** Have someone who did not write it review it. The [OWASP cheat sheets](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) are a good start.

None of these is difficult. The difficulty is that none of them ever ends.

## When to keep the managed provider

Keep it, or choose another one, if:

- customers require sign-in through their own company directory, with SAML and automatic user management, and it is not your main business to support that
- contracts or audits ask for certifications that the provider has and you do not
- several separate products or teams share the same users
- nobody has time for the list above
- it works, and the only complaint is that it is not elegant

The same question comes up with other services, such as [background jobs](/writing/self-hosted-task-runner-for-background-jobs), and I describe how to compare the full cost in [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs). A provider that costs money and never appears in your planning is doing its job. The move pays off when sign-in and your own data have to change together, again and again, and the border between them is what slows you down. It does not make a product team better at security than a company that does nothing else. It makes them responsible for something smaller that fits their product, and they have to keep earning that.

## What was tested

The code was run with Better Auth 1.7, NestJS 12, Node.js 24 and PostgreSQL 19, through real HTTP requests, and type-checked in strict mode. The old tokens were signed with a key made for the test. Not covered: a real sign-in through Google, a real Cognito user pool, and cookies over https behind a proxy. Test those three in your own staging environment, because they depend on settings that no example can contain.

## References

- [Better Auth: session management](https://better-auth.com/docs/concepts/session-management)
- [Better Auth: email OTP](https://better-auth.com/docs/plugins/email-otp)
- [Better Auth: users and accounts](https://better-auth.com/docs/concepts/users-accounts)
- [Better Auth: rate limit](https://better-auth.com/docs/concepts/rate-limit)
- [Better Auth: security](https://better-auth.com/docs/reference/security)
- [Amazon Cognito: verifying JSON web tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html)
- [Amazon Cognito: ending user sessions with token revocation](https://docs.aws.amazon.com/cognito/latest/developerguide/token-revocation.html)
- [OWASP: session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [MDN: Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
