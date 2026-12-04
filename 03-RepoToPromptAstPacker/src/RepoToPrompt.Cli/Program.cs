using RepoToPrompt.Core.Engine;
using RepoToPrompt.Core.Models;

string targetPath = args.Length > 0 ? args[0] : Directory.GetCurrentDirectory();
int budget = 12000;
PackingMode mode = PackingMode.SignaturesOnly;
string? focus = null;
string? outFile = null;

for (int i = 0; i < args.Length; i++)
{
    switch (args[i])
    {
        case "--path" when i + 1 < args.Length:
            targetPath = args[++i];
            break;
        case "--budget" when i + 1 < args.Length && int.TryParse(args[++i], out int b):
            budget = b;
            break;
        case "--mode" when i + 1 < args.Length && Enum.TryParse<PackingMode>(args[++i], true, out var m):
            mode = m;
            break;
        case "--focus" when i + 1 < args.Length:
            focus = args[++i];
            break;
        case "--out" when i + 1 < args.Length:
            outFile = args[++i];
            break;
    }
}

var packer = new RepoContextPacker();
var summary = packer.PackRepository(new PackOptions(targetPath, budget, mode, focus));

Console.WriteLine($"Scanned: {summary.TotalFilesScanned} files | Included: {summary.IncludedFiles} | Tokens: {summary.EstimatedTokens}/{summary.TokenBudget}");
if (!string.IsNullOrWhiteSpace(outFile))
{
    File.WriteAllText(outFile, summary.PromptMarkdown);
    Console.WriteLine($"Prompt written to: {outFile}");
}
else
{
    Console.WriteLine(summary.PromptMarkdown);
}
