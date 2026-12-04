using System.Text;
using System.Text.Json;
using RepoToPrompt.Core.Models;

namespace RepoToPrompt.Core.Engine;

/// <summary>
/// Scans a repository directory safely and packs AST/context under a token budget.
/// </summary>
public sealed class RepoContextPacker
{
    private static readonly HashSet<string> DefaultIgnoredDirs = new(StringComparer.OrdinalIgnoreCase)
    {
        ".git", ".vs", ".vscode", ".aifw-ade", "bin", "obj", "node_modules", "dist", "build", "packages", "__pycache__"
    };

    private static readonly HashSet<string> SupportedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".cs", ".ts", ".tsx", ".js", ".jsx", ".py", ".xaml", ".json", ".md", ".csproj", ".sln"
    };

    public PackSummary PackRepository(PackOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        string fullRoot = Path.GetFullPath(options.RootPath);
        if (!Directory.Exists(fullRoot))
        {
            throw new DirectoryNotFoundException($"Directory not found: {fullRoot}");
        }

        var ignored = new HashSet<string>(DefaultIgnoredDirs, StringComparer.OrdinalIgnoreCase);
        if (options.ExtraIgnoredDirs is not null)
        {
            foreach (var dir in options.ExtraIgnoredDirs) ignored.Add(dir);
        }

        var queryTerms = (options.FocusQuery ?? string.Empty)
            .Split([' ', ',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        var candidates = new List<PackedFileResult>();
        int totalScanned = 0;

        foreach (var filePath in EnumerateSafeFiles(fullRoot, ignored))
        {
            var info = new FileInfo(filePath);
            if (!SupportedExtensions.Contains(info.Extension) || info.Length > 512 * 1024)
            {
                continue;
            }

            totalScanned++;
            string raw = File.ReadAllText(filePath);
            string relPath = Path.GetRelativePath(fullRoot, filePath).Replace('\\', '/');
            string lang = AstContextExtractor.DetectLanguage(info.Extension);
            var symbols = AstContextExtractor.ExtractSymbols(raw, lang);

            string packed = options.Mode switch
            {
                PackingMode.SignaturesOnly => AstContextExtractor.BuildSignatureOutline(raw, lang, symbols),
                PackingMode.StrippedSource => AstContextExtractor.StripCommentsAndNoise(raw, lang),
                _ => raw.TrimEnd()
            };

            int origTokens = AstContextExtractor.EstimateTokens(raw);
            int packedTokens = AstContextExtractor.EstimateTokens(packed);
            double score = ScoreFileRelevance(relPath, symbols, packed, queryTerms);

            candidates.Add(new PackedFileResult(relPath, lang, origTokens, packedTokens, score, symbols, packed));
        }

        var ordered = candidates
            .OrderByDescending(c => c.RelevanceScore)
            .ThenBy(c => c.RelativePath, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var included = new List<PackedFileResult>();
        int usedTokens = 0;
        var md = new StringBuilder();
        md.AppendLine($"# Repository Context: {Path.GetFileName(fullRoot)}");
        md.AppendLine($"- Mode: `{options.Mode}` | Budget: `{options.TokenBudget}` tokens");
        if (!string.IsNullOrWhiteSpace(options.FocusQuery))
        {
            md.AppendLine($"- Focus Query: `{options.FocusQuery}`");
        }
        md.AppendLine();

        foreach (var item in ordered)
        {
            if (usedTokens + item.PackedTokens > options.TokenBudget && included.Count > 0)
            {
                continue;
            }

            included.Add(item);
            usedTokens += item.PackedTokens;

            md.AppendLine($"## `{item.RelativePath}` ({item.PackedTokens} tokens, symbols: {item.Symbols.Count})");
            md.AppendLine($"```{item.Language}");
            md.AppendLine(item.PackedContent);
            md.AppendLine("```");
            md.AppendLine();
        }

        return new PackSummary(totalScanned, included.Count, usedTokens, options.TokenBudget, md.ToString(), included);
    }

    public static void SavePresets(string filePath, IReadOnlyList<ProjectPreset> presets)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(filePath)!);
        File.WriteAllText(filePath, JsonSerializer.Serialize(presets, new JsonSerializerOptions { WriteIndented = true }));
    }

    public static List<ProjectPreset> LoadPresets(string filePath)
    {
        if (!File.Exists(filePath)) return [];
        return JsonSerializer.Deserialize<List<ProjectPreset>>(File.ReadAllText(filePath)) ?? [];
    }

    private static IEnumerable<string> EnumerateSafeFiles(string dir, HashSet<string> ignoredDirs)
    {
        foreach (var file in Directory.EnumerateFiles(dir))
        {
            yield return file;
        }

        foreach (var subDir in Directory.EnumerateDirectories(dir))
        {
            string name = Path.GetFileName(subDir);
            if (ignoredDirs.Contains(name)) continue;

            foreach (var nested in EnumerateSafeFiles(subDir, ignoredDirs))
            {
                yield return nested;
            }
        }
    }

    private static double ScoreFileRelevance(string relPath, IReadOnlyList<ParsedSymbol> symbols, string content, string[] queryTerms)
    {
        double score = 10.0;
        if (relPath.EndsWith(".cs", StringComparison.OrdinalIgnoreCase) ||
            relPath.EndsWith(".ts", StringComparison.OrdinalIgnoreCase) ||
            relPath.EndsWith(".py", StringComparison.OrdinalIgnoreCase))
        {
            score += 5.0;
        }

        score += Math.Min(10.0, symbols.Count * 0.8);

        foreach (var term in queryTerms)
        {
            if (relPath.Contains(term, StringComparison.OrdinalIgnoreCase)) score += 25.0;
            if (symbols.Any(s => s.Name.Contains(term, StringComparison.OrdinalIgnoreCase))) score += 30.0;
            if (content.Contains(term, StringComparison.OrdinalIgnoreCase)) score += 10.0;
        }
        return score;
    }
}
