using RepoToPrompt.Core.Engine;
using RepoToPrompt.Core.Models;

namespace RepoToPrompt.Tests;

public sealed class PackerTests
{
    [Fact]
    public void ExtractSymbols_FindsCSharpClassAndMethods()
    {
        const string code = """
            namespace Demo;
            // comment to ignore
            public sealed class OrderService
            {
                public int CalculateTotal(int price, int qty)
                {
                    return price * qty;
                }
            }
            """;

        var symbols = AstContextExtractor.ExtractSymbols(code, "csharp");

        Assert.Contains(symbols, s => s.Kind == "class" && s.Name == "OrderService");
        Assert.Contains(symbols, s => s.Kind == "method" && s.Name == "CalculateTotal");
    }

    [Fact]
    public void StripComments_RemovesCommentsButPreservesUrlsInStrings()
    {
        const string code = """
            // header comment
            string url = "https://example.com/api"; // trailing comment
            /* multi
               line */
            int x = 5;
            """;

        string stripped = AstContextExtractor.StripCommentsAndNoise(code, "csharp");

        Assert.DoesNotContain("header comment", stripped);
        Assert.DoesNotContain("trailing comment", stripped);
        Assert.DoesNotContain("multi", stripped);
        Assert.Contains("https://example.com/api", stripped);
    }

    [Fact]
    public void PackRepository_RespectsTokenBudgetAndFocusQuery()
    {
        string tempDir = Path.Combine(Path.GetTempPath(), $"rtp-test-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);
        try
        {
            File.WriteAllText(Path.Combine(tempDir, "PaymentProcessor.cs"), "public class PaymentProcessor { public void ChargeCard() {} }");
            File.WriteAllText(Path.Combine(tempDir, "Other.cs"), "public class Other { public void DoNothing() {} }");

            var packer = new RepoContextPacker();
            var summary = packer.PackRepository(new PackOptions(tempDir, 4000, PackingMode.SignaturesOnly, "PaymentProcessor"));

            Assert.Equal(2, summary.TotalFilesScanned);
            Assert.Equal("PaymentProcessor.cs", summary.Files[0].RelativePath);
            Assert.Contains("ChargeCard", summary.PromptMarkdown);
        }
        finally
        {
            Directory.Delete(tempDir, recursive: true);
        }
    }
}
