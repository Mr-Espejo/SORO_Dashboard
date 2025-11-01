
"use client";

import React, { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { createPatientsInBulkAction } from '@/app/actions/patientActions';
import type { PatientCreateInput } from '@/types/firestore';
import { Loader2, Upload, FileText, XCircle, CheckCircle, Download } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import Link from 'next/link';

interface BulkPatientUploadDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onUploadSuccess: () => void;
}

export function BulkPatientUploadDialog({ isOpen, onOpenChange, onUploadSuccess }: BulkPatientUploadDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<PatientCreateInput[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setError(null);
    setParsedData([]);
    const uploadedFile = acceptedFiles[0];
    if (uploadedFile && uploadedFile.type === 'text/csv') {
      setFile(uploadedFile);
      parseCsv(uploadedFile);
    } else {
      setError("Por favor, sube un archivo CSV válido.");
      setFile(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop,
    accept: { 'text/csv': ['.csv'] },
    multiple: false 
  });
  
  const parseCsv = (csvFile: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split(/\r\n|\n/).filter(line => line.trim() !== '');
      if (lines.length < 2) {
        setError("El archivo CSV está vacío o solo contiene la cabecera.");
        return;
      }
      
      const headers = lines[0].split(',').map(h => h.trim());
      const requiredHeaders = ['firstName', 'lastName', 'dateOfBirth', 'phone'];
      const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));

      if (missingHeaders.length > 0) {
        setError(`Faltan las siguientes columnas requeridas en el CSV: ${missingHeaders.join(', ')}.`);
        return;
      }

      const data: PatientCreateInput[] = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',');
        const entry: any = {};
        headers.forEach((header, index) => {
            entry[header] = values[index]?.trim() || '';
        });
        
        // Basic validation for required fields
        if(!entry.firstName || !entry.lastName || !entry.dateOfBirth || !entry.phone) {
            setError(`La fila ${i+1} tiene datos requeridos vacíos (firstName, lastName, dateOfBirth, phone). Por favor, revisa el archivo.`);
            setParsedData([]); // Clear parsed data on error
            return;
        }

        const patientInput: PatientCreateInput = {
            firstName: entry.firstName,
            lastName: entry.lastName,
            dateOfBirth: entry.dateOfBirth, // YYYY-MM-DD
            contact: {
                email: entry.email || '',
                phone: entry.phone || ''
            }
        };
        data.push(patientInput);
      }
      setParsedData(data);
    };
    reader.readAsText(csvFile);
  };

  const handleUpload = async () => {
    if (!user?.uid || parsedData.length === 0) {
      toast({ title: 'Error', description: 'No hay datos válidos para subir o no estás autenticado.', variant: 'destructive' });
      return;
    }
    setIsUploading(true);
    try {
      const result = await createPatientsInBulkAction(parsedData, user.uid);
      if (result.success) {
        toast({
          title: 'Éxito',
          description: `${result.createdCount} pacientes importados. Se omitieron ${result.skippedCount} duplicados por número de teléfono.`,
        });
        onUploadSuccess();
      } else {
        toast({
          title: 'Error en la importación',
          description: result.error || 'Ocurrió un error al guardar los pacientes.',
          variant: 'destructive',
        });
      }
    } catch (e) {
      console.error(e);
      toast({ title: 'Error Inesperado', description: 'No se pudo completar la importación.', variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  const resetState = () => {
    setFile(null);
    setParsedData([]);
    setError(null);
    onOpenChange(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={resetState}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Importar Pacientes desde CSV</DialogTitle>
          <DialogDescription>
            Sube un archivo CSV para añadir múltiples pacientes. Las columnas requeridas son: `firstName`, `lastName`, `dateOfBirth` (YYYY-MM-DD), y `phone`. La columna `email` es opcional.
            <Button variant="link" asChild className="p-0 h-auto -ml-1 mt-1">
              <Link href="/ejemplo-pacientes.csv" download>
                <Download className="mr-1 h-4 w-4" />
                Descargar archivo de ejemplo
              </Link>
            </Button>
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div 
            {...getRootProps()} 
            className={`p-10 border-2 border-dashed rounded-lg text-center cursor-pointer transition-colors ${
              isDragActive ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-2" />
            {isDragActive ? (
              <p>Suelta el archivo aquí...</p>
            ) : (
              <p>Arrastra y suelta un archivo CSV aquí, o haz clic para seleccionarlo.</p>
            )}
          </div>

          {file && !error && (
            <div className="flex items-center justify-between p-2 border rounded-md bg-muted/50">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                <span className="font-medium">{file.name}</span>
              </div>
              <span className="text-sm text-muted-foreground">{parsedData.length} pacientes encontrados</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive p-2 border border-destructive/50 bg-destructive/10 rounded-md">
              <XCircle className="h-5 w-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {parsedData.length > 0 && !error && (
            <div className="flex items-center gap-2 text-sm text-green-600 p-2 border border-green-500/50 bg-green-500/10 rounded-md">
                <CheckCircle className="h-5 w-5 flex-shrink-0" />
                <span>¡Archivo CSV validado con éxito! Listo para importar {parsedData.length} pacientes.</span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={resetState} disabled={isUploading}>
            Cancelar
          </Button>
          <Button onClick={handleUpload} disabled={isUploading || parsedData.length === 0 || !!error}>
            {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Importar {parsedData.length > 0 ? parsedData.length : ''} Pacientes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
