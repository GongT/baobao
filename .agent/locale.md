## Locale rules

- All documentation, comments, descriptive text, and log output messages should be in Chinese.
  - If you find any text you are editing is in English, translate it into Chinese. eg:

    ```js
    function add(a, b) {
      // calculate the sum of a and b
      return a + b;
    }

    function subtract(a, b) {
      // calculate the difference of a and b
      return a - b;
    }
    ```

    When you asked to "change add to multiply", you should do the following:

    ```js
    function multiply(a, b) {
        // 计算 a 和 b 的乘积
        return a * b;
    }

    function subtract(a, b) {
        // calculate the difference of a and b
        return a - b;
    }
    ```

- Only use end-of-line punctuation (periods, dot, etc.) in plain text (e.g., markdown). Do not use them in code files, including log messages, error messages.

- For colons ":", parentheses "()", semicolons ";", question marks "?", exclamation marks "!", and single quotes "'", always use English punctuation.

- For double quotes, use Chinese double quotes "“”" only in plain text, and use English double quotes '"' in code files.

- "in code files" means inside a file with a code extension (e.g., .ts, .js, .py, etc.) and code blocks in markdown. including comments in it.

## How to review code

#### The result:
- Should be in Chinese.
- List details of the problems found in `REVIEW.md` file.
- If `REVIEW.md` file already exists, append the new problems to it.
- Plan first, modify codes only after confirm.
- `.agent/last-review.txt` is the state file to record the last reviewed commit hash.

#### You can do three kinds of review:
1. Review worktree changes and/or last commit
2. Review the code since "last review"
3. Review the whole project

For job 1, don't write the state file. (REVIEW.md is still required)

Both job 2 and 3, you need to write the state file.

When you are asked to do job 2, but you can't find the state file, you should tell the user that you can't complete the task.

#### Problem template: (recommended not enforce)

```markdown
- 部分注释与代码逻辑不符  
    [file.ts](./@some/path/src/file.ts#L100-L102)
  
  > *详细说明（如果需要），以及建议的解决方案*  
  > 注释中说“Windows路径使用\”，代码中却使用了“/”  
  > 根据上下文和提交记录，建议更正注释

- “some_function”命名不符合规范  
    [file2.ts](./@some/path/src/file2.ts#L100-L102)
  
  > 本项目要求使用 camelCase，建议改为 `someFunction`

- 条件语句隐式类型转换  
    [usage.ts](./@some/path/src/usage.ts#L10)
    [define.ts](./@some/path/src/define.ts#L123-L456)
  
  > 语句`if (param1) throw ..`中，param1是一个可选参数。当其为0时输入有意义却被跳过  
  > 建议显示检查是否为undefined
```
