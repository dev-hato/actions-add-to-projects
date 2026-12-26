import assert from "node:assert/strict";
import test from "node:test";
import { script } from "../dist/remove_prs_and_issues.js";

process.env.PROJECT_URL = "https://github.com/orgs/test/projects/1";

const open = { id: "open", content: { __typename: "Issue", closed: false } };
const merged = {
  id: "merged",
  content: { __typename: "PullRequest", closed: true },
};
const closed = { id: "closed", content: { __typename: "Issue", closed: true } };

async function cleanup(totalCount, pages) {
  const mutations = [];
  let page = 0;
  await script({
    async graphql(query) {
      if (query.includes("deleteProjectV2Item")) {
        mutations.push(query);
        return {};
      }
      assert.match(query, /content\s*\{\s*__typename/);
      assert.ok(query.includes(`items(first: ${page === 0 ? 50 : 10}`));
      if (page > 0) {
        assert.ok(query.includes(`after: "cursor-${page}"`));
      }
      const nodes = pages[page++];
      const items = {
        totalCount,
        pageInfo: {
          hasNextPage: page < pages.length,
          endCursor: `cursor-${page}`,
        },
        nodes,
      };
      return { organization: { projectV2: { id: "project", items } } };
    },
  });
  return mutations;
}

test("keep all items below the cleanup threshold", async () => {
  assert.deepEqual(await cleanup(49999, [[closed]]), []);
});

test("at the threshold remove only the first closed item", async () => {
  const queries = await cleanup(50000, [[open, merged, closed]]);
  assert.equal(queries.length, 1);
  assert.match(queries[0], /itemId: "merged"/);
});

test("skip draft issues and inaccessible items across pages", async () => {
  const queries = await cleanup(50000, [
    [{ id: "draft", content: { __typename: "DraftIssue" } }, null, open],
    [{ id: "hidden", content: null }, closed, merged],
  ]);
  assert.equal(queries.length, 1);
  assert.match(queries[0], /itemId: "closed"/);
});

test("leave the project alone when no eligible item is visible", async () => {
  assert.deepEqual(await cleanup(50000, [[null, { id: "hidden" }, open]]), []);
});

test("count skipped items toward the 70-item limit", async () => {
  const pages = [
    Array(50).fill(open),
    Array(10).fill(null),
    Array(10).fill({ id: "hidden", content: null }),
    [closed],
  ];
  assert.deepEqual(await cleanup(50000, pages), []);
});
