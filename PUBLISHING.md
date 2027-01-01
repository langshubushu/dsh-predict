# 发布说明（维护者）

> 这是给维护者看的发布步骤，不是最终用户说明。当前只完成了本地发布准备，尚未创建 GitHub 仓库、未上传 Release、未提交 DSH Market PR。

## 已确定的公开信息

- 包名：`@langshubushu/dsh-predict`
- 版本：`2.0.4`
- 许可证：MIT（版权人 `langshubushu`，年份 2027；若要换许可证，在首次公开前改 `LICENSE`、`package.json` 和 README）
- 目标仓库：`https://github.com/langshubushu/dsh-predict`
- 默认分支：`main`
- 首个 Release 标签：`v2.0.4`
- 预构建包：`dist/langshubushu-dsh-predict-2.0.4.tgz`
- DSH Market 条目：`contrib/awesome-dsh-plugin/langshubushu__dsh-predict.yml`

## 还需要维护者确认后执行

1. **创建 GitHub 仓库并推送**（需要用户确认后才做）

   ```sh
   gh repo create langshubushu/dsh-predict --public --source . --remote origin --push --description "Next-prompt predictions for DeepSeek Harness"
   gh repo edit langshubushu/dsh-predict --add-topic dsh-plugin
   ```

2. **创建 v2.0.4 Release 并上传预构建包**

   ```sh
   gh release create v2.0.4 dist/langshubushu-dsh-predict-2.0.4.tgz --title "v2.0.4" --notes-file CHANGELOG.md
   ```

   市场条目里的 tarball 链接要求 Release 附件名正好是 `langshubushu-dsh-predict-2.0.4.tgz`。

3. **等待仓库创建满 1 天**。DSH Market 自动检查要求目标仓库至少 1 天，刚创建的仓库会被挡下；1 天后重新检查即可，不用改内容。

4. **提交 DSH Market 条目 PR**（需要用户确认后才做）

   - 向 `awesome-dsh-plugin/awesome-dsh-plugin` 提 PR，只新增 `data/plugins/langshubushu__dsh-predict.yml`，内容使用本仓库的 `contrib/awesome-dsh-plugin/langshubushu__dsh-predict.yml`。
   - 在该仓库运行 `npm ci && node scripts/generate-readme.mjs`，让 README 由脚本生成，不要手改。
   - 不要在这个 PR 里改其他插件条目。

## npm 说明

当前本机 npm 未登录，且 `dsh-predict` 这个无作用域包名已被占用。DSH Market 收录不依赖 npm；本仓库通过 GitHub Release 的 `.tgz` 提供预构建安装包。若以后要发布 npm，需先以拥有 `@langshubushu` 作用域权限的账号登录，并核对 registry 的 `latest` 与 tarball 可下载后再更新，不在当前准备范围内。

## 本地验证命令

```sh
npm test
npm pack --pack-destination dist
tar -tzf dist/langshubushu-dsh-predict-2.0.4.tgz
```
