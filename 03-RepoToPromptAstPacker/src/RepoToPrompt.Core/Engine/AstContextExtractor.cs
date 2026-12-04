using System.Text;
using System.Text.RegularExpressions;
using RepoToPrompt.Core.Models;

namespace RepoToPrompt.Core.Engine;

/// <summary>
/// Structural AST/signature extractor and comment stripper for C#, JS/TS, and Python.
/// </summary>
public static partial class AstContextExtractor
{
    [GeneratedRegex(@"^\s*(?:public|private|protected|internal|static|sealed|abstract|partial|async|virtual|override|readonly|export|default|\s)*\b(class|interface|record|struct|enum)\s+([A-Za-z_][A-Za-z0-9_<>]*)", RegexOptions.Compiled)]
    private static partial Regex CSharpOrTsTypeRegex();

    [GeneratedRegex(@"^\s*(?:public|private|protected|internal|static|async|virtual|override|sealed|extern|export|function|\s)*\b([A-Za-z_][A-Za-z0-9_<>\[\],\s\?]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", RegexOptions.Compiled)]
    private static partial Regex MethodSignatureRegex();

    [GeneratedRegex(@"^\s*(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:->\s*([^:]+))?:", RegexOptions.Compiled)]
    private static partial Regex PythonDefRegex();

    [GeneratedRegex(@"^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", RegexOptions.Compiled)]
    private static partial Regex JsFunctionRegex();

    public static string DetectLanguage(string extension) => extension.ToLowerInvariant() switch
    {
        ".cs" => "csharp",
        ".ts" or ".tsx" => "typescript",
        ".js" or ".jsx" => "javascript",
        ".py" => "python",
        ".xaml" => "xml",
        ".json" => "json",
        ".md" => "markdown",
        _ => "text"
    };

    public static int EstimateTokens(string text)
    {
        if (string.IsNullOrEmpty(text)) return 0;
        return Math.Max(1, (int)Math.Ceiling(text.Length / 3.8));
    }

    public static IReadOnlyList<ParsedSymbol> ExtractSymbols(string source, string language)
    {
        var symbols = new List<ParsedSymbol>();
        var lines = source.Split('\n');

        for (int i = 0; i < lines.Length; i++)
        {
            string line = lines[i].TrimEnd('\r');
            string trimmed = line.TrimStart();
            if (string.IsNullOrWhiteSpace(trimmed) || trimmed.StartsWith("//") || trimmed.StartsWith("#") || trimmed.StartsWith("/*"))
            {
                continue;
            }

            if (language == "python")
            {
                if (trimmed.StartsWith("class "))
                {
                    var name = trimmed[6..].Split('(', ':')[0].Trim();
                    symbols.Add(new("class", name, trimmed.TrimEnd(':'), i + 1));
                    continue;
                }
                var pyDef = PythonDefRegex().Match(line);
                if (pyDef.Success)
                {
                    symbols.Add(new("function", pyDef.Groups[1].Value, trimmed.TrimEnd(':'), i + 1));
                }
                continue;
            }

            var typeMatch = CSharpOrTsTypeRegex().Match(line);
            if (typeMatch.Success)
            {
                symbols.Add(new(typeMatch.Groups[1].Value, typeMatch.Groups[2].Value, trimmed.TrimEnd('{', ' '), i + 1));
                continue;
            }

            if (language is "javascript" or "typescript")
            {
                var jsFn = JsFunctionRegex().Match(line);
                if (jsFn.Success)
                {
                    symbols.Add(new("function", jsFn.Groups[1].Value, trimmed.TrimEnd('{', ' '), i + 1));
                    continue;
                }
            }

            if (language is "csharp" or "typescript" or "javascript")
            {
                if (trimmed.StartsWith("if ") || trimmed.StartsWith("for ") || trimmed.StartsWith("while ") ||
                    trimmed.StartsWith("switch ") || trimmed.StartsWith("catch ") || trimmed.StartsWith("return "))
                {
                    continue;
                }

                var methodMatch = MethodSignatureRegex().Match(line);
                if (methodMatch.Success)
                {
                    string name = methodMatch.Groups[2].Value;
                    if (name is not ("if" or "for" or "while" or "switch" or "catch" or "new"))
                    {
                        symbols.Add(new("method", name, trimmed.TrimEnd('{', ';', ' '), i + 1));
                    }
                }
            }
        }

        return symbols;
    }

    public static string StripCommentsAndNoise(string source, string language)
    {
        var sb = new StringBuilder();
        bool inBlockComment = false;
        var lines = source.Split('\n');

        foreach (var raw in lines)
        {
            string line = raw.TrimEnd('\r');
            string trimmed = line.Trim();

            if (language == "python")
            {
                if (trimmed.StartsWith('#') || string.IsNullOrWhiteSpace(trimmed)) continue;
                sb.AppendLine(line);
                continue;
            }

            if (inBlockComment)
            {
                int endIdx = line.IndexOf("*/", StringComparison.Ordinal);
                if (endIdx >= 0)
                {
                    inBlockComment = false;
                    line = line[(endIdx + 2)..];
                }
                else
                {
                    continue;
                }
            }

            int blockStart = FindTokenOutsideString(line, "/*");
            if (blockStart >= 0)
            {
                int blockEnd = line.IndexOf("*/", blockStart + 2, StringComparison.Ordinal);
                if (blockEnd >= 0)
                {
                    line = line.Remove(blockStart, blockEnd - blockStart + 2);
                }
                else
                {
                    line = line[..blockStart];
                    inBlockComment = true;
                }
            }

            int lineComment = FindTokenOutsideString(line, "//");
            if (lineComment >= 0)
            {
                line = line[..lineComment];
            }

            if (!string.IsNullOrWhiteSpace(line))
            {
                sb.AppendLine(line.TrimEnd());
            }
        }

        return sb.ToString().TrimEnd();
    }

    public static string BuildSignatureOutline(string source, string language, IReadOnlyList<ParsedSymbol> symbols)
    {
        if (symbols.Count == 0)
        {
            return StripCommentsAndNoise(source, language);
        }

        var sb = new StringBuilder();
        foreach (var line in source.Split('\n'))
        {
            var trimmed = line.Trim();
            if (trimmed.StartsWith("using ") || trimmed.StartsWith("import ") || trimmed.StartsWith("from ") || trimmed.StartsWith("namespace "))
            {
                sb.AppendLine(trimmed);
            }
        }

        foreach (var sym in symbols)
        {
            sb.AppendLine($"// L{sym.LineNumber} [{sym.Kind}] {sym.Name}");
            sb.AppendLine(sym.Signature);
        }

        return sb.ToString().TrimEnd();
    }

    private static int FindTokenOutsideString(string line, string token)
    {
        bool inDouble = false;
        bool inSingle = false;
        for (int i = 0; i <= line.Length - token.Length; i++)
        {
            char c = line[i];
            if (c == '"' && !inSingle && (i == 0 || line[i - 1] != '\\'))
            {
                inDouble = !inDouble;
            }
            else if (c == '\'' && !inDouble && (i == 0 || line[i - 1] != '\\'))
            {
                inSingle = !inSingle;
            }
            else if (!inDouble && !inSingle && line.AsSpan(i).StartsWith(token, StringComparison.Ordinal))
            {
                return i;
            }
        }
        return -1;
    }
}
