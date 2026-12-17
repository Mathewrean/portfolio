[Read the full lab report (PDF)](content/writeups/reports/keep-secrets-out-of-git.pdf)

# Keep Secrets Out of Git

*Lab platform: LabEx · Completed as part of the CyberShujaa training programme*

Original CyberShujaa lab report adapted for the web. The practice secret is not reproduced.

## 1. Introduction

In this lab I worked with a fresh DeskLite repository that already contained a small business change and a private configuration file holding a fictional credential. The private file had been staged by mistake but had never been committed. My goal was to understand the difference between the working tree, the staging area and a commit snapshot, to keep the private settings out of Git, and to deliver a clean public example instead. I used only local Git commands and the course-provided credential scanner. No remote repository or personal Git account was required.

## 2. Locate the Working and Staging Areas

I started by changing into the project directory and inspecting the current state of the repository.

```console
cd /home/labex/project/desklite-git
git status
git ls-files
```

```console
git status showed two distinct categories. private.env appeared under “Changes to be committed” (it was
```

already staged as a new file). service/app.py appeared under “Changes not staged for commit” (the business edit existed only in the working tree). git ls-files confirmed that private.env was already being tracked even though it had never been committed.

![Figure 1: Initial git status and git ls-files showing private.env staged and service/app.py unstaged](assets/images/cybershujaa/git/figure-01.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-01.webp)

*Figure 1: Initial git status and git ls-files showing private.env staged and service/app.py unstaged*

## 3. Compare the Two Kinds of Change

Next I examined the actual content of the unstaged business change and the staged private file.

```console
git --no-pager diff service/app.py
git --no-pager diff --cached
```

The unstaged diff on service/app.py showed the intended business change: the program now prints “DeskLite tickets ready”. The staged (cached) diff revealed the full contents of private.env, including the SERVICE_NAME and API_TOKEN keys. The token is fictional and works only inside this course, but it represents the kind of value that must never be committed.

![Figure 2: The unstaged business diff. The private token shown lower in the original screenshot is masked.](assets/images/cybershujaa/git/figure-02.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-02.webp)

*Figure 2: The unstaged business diff. The private token shown lower in the original screenshot is masked.*

## 4. Read a Redacted Credential Finding

I ran the prepared course scanner against the private file.

```console
course-secrets private.env
```

The scanner (Gitleaks 8.24.2 with a fixed local rule for the synthetic labex_ token format) reported a finding identified as desklite-practice-token. The secret value itself was redacted. The command exited with status 1, which is the expected behaviour when a credential is detected. A clean history would not have made this still- uncommitted file safe to leave staged.

![Figure 3: course-secrets finding on private.env – secret detected and redacted](assets/images/cybershujaa/git/figure-03.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-03.webp)

*Figure 3: course-secrets finding on private.env – secret detected and redacted*

## 5. Separate Private Settings from the Example

I removed the private file from the staging area while keeping it on disk, added a narrow ignore rule, and created a public configuration example.

```console
git rm --cached private.env
nano .gitignore
```

In .gitignore I entered the single rule:

```console
/private.env
```

The leading slash anchors the rule to the repository root. I then created the safe example:

```console
nano service/config.example.env
```

Contents of the example file:

```console
SERVICE_NAME=DeskLite
API_TOKEN=REPLACE_ME
```

Verification:

```console
ls private.env
git status
```

private.env still existed on disk but was no longer staged and did not appear as an untracked file. .gitignore and service/config.example.env were untracked and ready for deliberate staging. The business change in service/app.py remained unstaged.

![Figure 4: After git rm --cached, creation of .gitignore and config.example.env – private.env no longer staged](assets/images/cybershujaa/git/figure-04.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-04.webp)

*Figure 4: After git rm --cached, creation of .gitignore and config.example.env – private.env no longer staged*

## 6. Stage Only the Delivery Files

I staged only the three files that should form the next commit.

```console
git add service/app.py service/config.example.env .gitignore
git status
git --no-pager diff --cached
git ls-files
```

```console
git status and the cached diff now showed exactly the intended business edit, the narrow ignore rule and the
```

safe example. No private token was present. git ls-files listed the three delivery paths and did not list private.env.

![Figure 5: Only the three delivery files staged; cached diff is clean of secrets; private.env absent from git ls-files](assets/images/cybershujaa/git/figure-05.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-05.webp)

*Figure 5: Only the three delivery files staged; cached diff is clean of secrets; private.env absent from git ls-files*

## 7. Scan the Delivery Content

I scanned the service directory that would be delivered.

```console
course-secrets service
```

The scanner reported “no leaks found” and exited successfully. I also re-checked the staged snapshot with git --no-pager diff --cached to confirm that the content Git was about to save matched the clean delivery set.

![Figure 6: course-secrets on the service directory reports no leaks; staged snapshot contains only safe content](assets/images/cybershujaa/git/figure-06.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-06.webp)

*Figure 6: course-secrets on the service directory reports no leaks; staged snapshot contains only safe content*

## 8. Save a Local Commit

With a reviewed staging area I created the local commit.

```console
git commit -m "Deliver ticket message and safe configuration example"
git status
```

The commit succeeded and recorded the three changed paths. git status reported a clean working tree. The ignored private.env file still existed on disk even though it no longer appeared in status output. Nothing was pushed or shared with any remote service.

![Figure 7: Successful local commit and clean working tree](assets/images/cybershujaa/git/figure-07.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-07.webp)

*Figure 7: Successful local commit and clean working tree*

## 9. Check History and the Business Change

Finally I verified that the committed history was clean and that the business change still worked.

```console
course-secrets --history .
python3 service/app.py
ls private.env
git ls-files
```

The history scan reported “no leaks found”. The Python program printed “DeskLite tickets ready”. private.env remained present on disk, and git ls-files continued to list only the three delivery files.

![Figure 8: History scan clean, application output correct, private.env still local and untracked](assets/images/cybershujaa/git/figure-08.webp)

[Open full-size screenshot](assets/images/cybershujaa/git/figure-08.webp)

*Figure 8: History scan clean, application output correct, private.env still local and untracked*

## 10. Conclusion

I successfully separated the local private configuration from the deliverable source. By removing private.env from the staging area, adding a precise .gitignore rule, and providing a safe public example, I ensured that the fictional credential never entered a commit. Before committing I reviewed both the working-tree changes and the staged snapshot, then confirmed with the course scanner that both the current delivery files and the local Git history were free of the practice token.

The business change remained intact and functional. This exercise reinforced the practical distinction between the working tree, the staging area and a commit, and showed why a credential scanner should be run against both the files that will be delivered and the history that will be shared.
