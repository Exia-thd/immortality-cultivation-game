namespace RepoToPrompt.Core.Models;

public enum PackingMode
{
    SignaturesOnly,
    StrippedSource,
    FullSource
}

public sealed record PackOptions(
    string RootPath,
    int TokenBudget = 12000,
    PackingMode Mode = PackingMode.SignaturesOnly,
    string? FocusQuery = null,
    IReadOnlyCollection<string>? ExtraIgnoredDirs = null);

public sealed record ParsedSymbol(
    string Kind,
    string Name,
    string Signature,
    int LineNumber);

public sealed record PackedFileResult(
    string RelativePath,
    string Language,
    int OriginalTokens,
    int PackedTokens,
    double RelevanceScore,
    IReadOnlyList<ParsedSymbol> Symbols,
    string PackedContent);

public sealed record PackSummary(
    int TotalFilesScanned,
    int IncludedFiles,
    int EstimatedTokens,
    int TokenBudget,
    string PromptMarkdown,
    IReadOnlyList<PackedFileResult> Files);

public sealed record ProjectPreset(
    string Name,
    string RootPath,
    int TokenBudget,
    PackingMode Mode,
    string? FocusQuery);
