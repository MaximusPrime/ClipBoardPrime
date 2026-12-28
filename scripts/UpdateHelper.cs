using System;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Forms;

// Windows GUI helper. Runs outside the install tree so NSIS can replace it.
internal static class UpdateHelper
{
    static string Env(string key) { return Environment.GetEnvironmentVariable("CBP_" + key); }

    static void Verify(string file)
    {
        using (var stream = File.OpenRead(file))
        using (var sha = SHA256.Create())
        {
            var digest = BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "");
            if (!String.Equals(digest, Env("HASH"), StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Package checksum mismatch");
        }
    }

    static Process Launch(string file, string args)
    {
        return Process.Start(new ProcessStartInfo(file, args) {
            WorkingDirectory = Path.GetDirectoryName(file), UseShellExecute = true
        });
    }

    static void ReplacePortable(string file, string original, string backup)
    {
        // The portable wrapper can still hold its executable after Electron exits.
        for (int attempt = 0; ; attempt++)
        {
            try { File.Replace(file, original, backup); break; }
            catch (Exception error)
            {
                if (!(error is IOException) && !(error is UnauthorizedAccessException)) throw;
                if (attempt >= 120 || File.Exists(backup)) throw;
                Thread.Sleep(250);
            }
        }
        try { Launch(original, ""); }
        catch
        {
            File.Replace(backup, original, null);
            throw;
        }
        try { File.Delete(backup); } catch (IOException) { } catch (UnauthorizedAccessException) { }
    }

    [STAThread]
    static int Main()
    {
        string file = Env("FILE");
        string portable = Env("PORTABLE");
        string original = String.IsNullOrEmpty(portable) ? Env("ORIGINAL") : portable;
        if (String.IsNullOrEmpty(file) || String.IsNullOrEmpty(original)) return 1;
        string dir = Path.GetDirectoryName(file);
        string backup = Path.Combine(dir, "previous.exe");
        string commit = Path.Combine(dir, "install");
        string ready = Path.Combine(dir, "ready");
        bool closing = false;
        try
        {
            using (var parent = Process.GetProcessById(Int32.Parse(Env("PARENT"))))
            {
                Verify(file);
                File.WriteAllText(ready, "");
                for (int i = 0; i < 300 && !File.Exists(commit); i++) Thread.Sleep(100);
                if (!File.Exists(commit)) return 1;
                closing = true;
                if (!parent.WaitForExit(60000)) throw new TimeoutException();
            }
            Verify(file);
            if (!String.IsNullOrEmpty(portable)) ReplacePortable(file, original, backup);
            else
            {
                using (var installer = Launch(file, "/S --updated --force-run"))
                {
                    installer.WaitForExit();
                    if (installer.ExitCode != 0) throw new InvalidOperationException();
                }
            }
            return 0;
        }
        catch (Exception error)
        {
            if (closing)
            {
                MessageBox.Show(Env("FAILURE"), "ClipBoardPrime", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                if (!(error is TimeoutException) && File.Exists(original))
                {
                    try { Launch(original, ""); } catch { }
                }
            }
            return 1;
        }
        finally
        {
            try
            {
                File.Delete(ready);
                File.Delete(commit);
                if (!File.Exists(backup)) File.Delete(file);
                Directory.Delete(dir);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
    }
}
