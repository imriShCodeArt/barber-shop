# Rails by Clear Web — Roadmap

**Draft for founder review · Current milestone — Product definition**

## Vision

Give human developers and AI coding agents a shared way to build and extend web applications. A team should be able to replace an interface, change a business rule in one place and verify that every client still follows it.

## V1 goal

A developer can generate a project, run it locally, customize it and deploy it independently. Booking is the first end-to-end demonstration. The architecture checks must work without knowing anything about appointments.

## Now — Define the product

The [skeleton branch](https://github.com/imriShCodeArt/barber-shop/tree/skeleton) is the starting point for this version. The founder reviews the proposed scope, starter choices, extension points and architectural boundaries. This milestone is complete when the founder accepts the v1 definitions and the team can use them to evaluate a generated application.

## Next — Build and validate v1

| Milestone | What demonstrates success |
| --- | --- |
| 2. Application initialization | A developer generates a basic Next.js app outside the Rails repository and runs it locally. A placeholder starter demonstrates that selection works. |
| 3. Architecture foundation | A developer or agent can follow the same conventions. Local checks and CI reject a forbidden dependency, explain why and pass after the fix. |
| 4. Starter system | Backend Only, Minimal Next.js and Complete Next.js all run locally with the same extensible backend and architecture checks. |
| 5. Feature composition | Prompts and flags produce equivalent configurations. Invalid choices fail before files are written. A team can manage services, book appointments and record walk-ins across workers. |
| 6. Customization | A developer builds a new booking section and changes a cutoff rule once. The new UI and direct backend requests enforce the same rule. |
| 7. Deployment | A developer follows each supported deployment guide from a fresh project and verifies a working feature on the deployed application. |
| 8. V1 validation | All [v1 acceptance tests](PRODUCT_SPEC.md#v1-acceptance-tests) pass across the supported configurations, including layouts, languages and architecture checks. |

## Later — Prove and expand

**9. Production readiness.** Validate that businesses can rely on Rails for daily operations. Demonstrate that maintainers can upgrade a customized application and recover from a failed deployment without losing business data.

**10. Ecosystem expansion.** Use a second business domain to test which capabilities transfer. Demonstrate that an independent contributor can build and maintain an extension through documented public interfaces.

## How we prioritize

Choose work that removes the next obstacle to demonstrating the current milestone. For example, prove that a generated app runs independently before expanding the starter catalog.

Keep tasks, dependencies and validation evidence in [Project #9](https://github.com/users/imriShCodeArt/projects/9). Update this roadmap when the current milestone, scope or priorities change.
