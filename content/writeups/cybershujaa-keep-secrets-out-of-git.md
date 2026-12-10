# Keeping Secrets Out of Git: Catching a Credential Before Commit

My CyberShujaa lab began with two changes in a small repository: a legitimate edit to the application, and a private settings file staged by mistake. The important detail was that the private file had not been committed. I could remove it from the next snapshot without deleting it from my machine or undoing the business change.

## Look at what Git is going to commit

The working tree is what I can see on disk. The index is Git’s proposed next snapshot. I looked at both views because a clean-looking file explorer tells me nothing about what has already been staged.

```console
git status --short
git diff --cached --name-only
git diff --name-only
```

In a private terminal, inspect the staged diff as well. Don’t paste it into chat, an issue, or CI logs if it may contain a secret.

## Remove the secret from the snapshot, not the machine

In the lab the private file was a newly staged file. I unstaged it, added a precise ignore rule, and created a public sample that contained only a placeholder. These are example file names, not the original lab files.

```console
git restore --staged -- .env.local
printf '\n/.env.local\n' >> .gitignore
printf 'API_TOKEN=replace-me\n' > .env.example
git check-ignore -- .env.local
git add -- .gitignore .env.example
git diff --cached --name-only
```

I staged the legitimate application change separately after reviewing it. I then used the course scanner on the delivery files and on Git history. The sample was clean, and the practice token never entered a commit.

## When this procedure is not enough

An ignore rule does not untrack an already tracked file or erase history. If a real secret reached a commit or was shared, rotate or revoke it first, assess where it traveled, and coordinate any history cleanup with collaborators. The distinction I’ll keep using: *unstaging changes the next commit, not any previous one*.

[Git: git restore](https://git-scm.com/docs/git-restore) · [GitHub: removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
