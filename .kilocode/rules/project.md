# project.md

Everything is planned and listed in the plans folder.

## Guidelines

- Follow the plans folder for any changes or updates.
- Whenever a user wanted to store memory of current conversation with a command "save memory", maintain a versionized history of the conversation inside @memories folder of this repo.
For ex.
If a user tells you to save memory, you should create memory_v1.md file inside @memories folder and save the current progress summary in it. if memory_v1.md already exists, you should create memory_v2.md file and save the current progress summary in it.
- Always refer to the latest version of memory to know what has been done so far. only refer the last version of memory.
- whenever a API is getting created or updated, make sure to maintain swagger documentation for it. This is very important as front-end team would be using it to generate UI for the API.


## Basic configuration
- We would be using Bun as our primary runtime, bunx and package manager.
- We would be using Elysia as our primary framework.
- We would be using Supabase as our primary database.
- We would be using Redis as our primary cache.
- We would be using BullMQ as our primary queue.
- We would be using Puppeteer as our primary headless browser.
- We would be using Socket.io as our primary real-time communication.
- We would be using TypeScript as our primary language.