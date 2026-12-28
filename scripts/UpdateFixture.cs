using System;
using System.IO;

internal static class UpdateFixture
{
    static void Main(string[] args)
    {
        File.WriteAllText(Environment.GetEnvironmentVariable("CBP_TEST_MARKER"), String.Join(" ", args));
    }
}
