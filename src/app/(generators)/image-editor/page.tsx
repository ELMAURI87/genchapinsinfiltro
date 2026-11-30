
"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Sparkles, X, AlertTriangle, Camera, Upload, SwitchCamera, Zap, Download } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {generateImage, generateImageMultimodal} from '@/lib/gemini';
import {
  type ModifyExistingImageOutput,
} from "@/ai/flows/modify-existing-image";
import { Skeleton } from "@/components/ui/skeleton";
import { ShareButtons } from "@/components/share-buttons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon3D } from "@/components/icon-3d";

const formSchema = z.object({
  prompt: z.string().min(3, "El prompt debe tener al menos 3 caracteres."),
  imageDataUri: z.string().optional(),
});

export default function ImageEditorPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ModifyExistingImageOutput | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [isFlashOn, setIsFlashOn] = useState(false);
  const [isFlashAvailable, setIsFlashAvailable] = useState(false);

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      prompt: "",
      imageDataUri: undefined,
    },
  });

  useEffect(() => {
    let isCancelled = false;
    let localStream: MediaStream | null = null;
  
    const setupCamera = async () => {
      if (!isCameraOpen) {
        if (cameraStream) {
          cameraStream.getTracks().forEach(track => track.stop());
          setCameraStream(null);
          setIsFlashAvailable(false);
          setIsFlashOn(false);
        }
        return;
      }
  
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter(d => d.kind === 'videoinput');
        if (!isCancelled) {
            setHasMultipleCameras(videoInputs.length > 1);
        }

        const constraints: MediaStreamConstraints = {
            video: {
                facingMode: facingMode
            }
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        localStream = stream;
        
        if (isCancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
  
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraStream(stream);
        
        const videoTrack = stream.getVideoTracks()[0];
        const capabilities = videoTrack.getCapabilities();
        
        if (facingMode === 'environment' && capabilities.torch) {
          setIsFlashAvailable(true);
        } else {
          setIsFlashAvailable(false);
          setIsFlashOn(false);
        }
  
      } catch (err) {
        console.error("Error accessing camera: ", err);
        let description = "No se pudo acceder a la cámara. Asegúrate de tener los permisos habilitados.";
        if(err instanceof Error) {
            if (err.name === "NotAllowedError") {
                description = "Permiso para acceder a la cámara denegado. Por favor, habilítalo en la configuración de tu navegador.";
            } else if (err.name === "OverconstrainedError" || err.name === "ConstraintNotSatisfiedError") {
                description = `Tu dispositivo no soporta el modo de cámara solicitado.`;
            }
        }
        toast({
          variant: "destructive",
          title: "Error de Cámara",
          description: description,
        });
        setIsCameraOpen(false);
      }
    };
  
    setupCamera();
  
    return () => {
      isCancelled = true;
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isCameraOpen, facingMode, toast]);


  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUri = reader.result as string;
        setImagePreview(dataUri);
        form.setValue("imageDataUri", dataUri);
      };
      reader.readAsDataURL(file);
    }
    if (event.target) {
        event.target.value = ''; // Reset file input
    }
  };
  
  const clearImage = () => {
    setImagePreview(null);
    form.setValue("imageDataUri", undefined);
    if(fileInputRef1.current) fileInputRef1.current.value = "";
    setResult(null);
    setError(null);
  };

  const openCamera = () => {
    setIsCameraOpen(true);
  };

  const closeCamera = () => {
    setIsCameraOpen(false);
  };

  const switchCamera = () => {
    if (hasMultipleCameras) {
      setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    }
  };
  
  const toggleFlash = async () => {
    if (!cameraStream || !isFlashAvailable) return;
    const videoTrack = cameraStream.getVideoTracks()[0];
    try {
        await videoTrack.applyConstraints({
            advanced: [{ torch: !isFlashOn }]
        });
        setIsFlashOn(!isFlashOn);
    } catch (err) {
        console.error("Error toggling flash: ", err);
        toast({
            variant: "destructive",
            title: "Error de Flash",
            description: "No se pudo cambiar el estado del flash.",
        });
    }
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (context) {
        const isFrontCamera = facingMode === 'user';
        if (isFrontCamera) {
          context.translate(video.videoWidth, 0);
          context.scale(-1, 1);
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
      }
      const dataUri = canvas.toDataURL('image/png');
      
      setImagePreview(dataUri);
      form.setValue("imageDataUri", dataUri);
      closeCamera();
    }
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      let imageUrl;
      if (values.imageDataUri) {
        imageUrl = await generateImageMultimodal(values.prompt, [values.imageDataUri]);
      } else {
        imageUrl = await generateImage(values.prompt);
      }

      if (!imageUrl) {
        throw new Error('La IA no devolvió una imagen.');
      }

      setResult({
        modifiedImageDataUri: imageUrl,
      });
    } catch (error: any) {
      const errorMessage = error?.message || "No se pudo generar la imagen. Inténtalo de nuevo.";

      setError(errorMessage);
      toast({
        variant: "destructive",
        title: "Error de Generación",
        description: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  }
  
  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey) {
      event.preventDefault();
      form.handleSubmit(onSubmit)();
    }
  };

  const displayImage = result?.modifiedImageDataUri;
  const hasInputImages = !!imagePreview;

  const handleDownload = () => {
    if (!displayImage) return;
    const link = document.createElement("a");
    link.href = displayImage;
    link.download = "imagen-editada.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid md:grid-cols-2 gap-8 max-w-6xl mx-auto">
          <div className="md:col-span-1 flex flex-col gap-8">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card className="flex-grow border-primary/20 shadow-xl shadow-primary/5 overflow-hidden">
                <CardHeader className="space-y-4 pb-8">
                  <CardTitle className="font-headline text-3xl bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent leading-tight">
                    Editor de Imágenes con IA
                  </CardTitle>
                  <CardDescription className="text-base md:text-lg">
                    Sube una imagen, tómala con tu cámara o crea una nueva desde cero.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <FormField
                    control={form.control}
                    name="prompt"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-bold">Prompt</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder={
                              hasInputImages
                                ? "Ej: Convierte esta foto a un estilo de acuarela"
                                : "Ej: Un quetzal volando sobre el lago de Atitlán"
                            }
                            onKeyDown={handleKeyDown}
                            className="bg-muted/30 focus:bg-background transition-colors text-base min-h-[120px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button 
                    type="submit" 
                    disabled={loading} 
                    className="w-full bg-accent text-accent-foreground hover:bg-accent/90 h-12 text-lg shadow-md"
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <Sparkles className="animate-spin h-5 w-5" />
                        Generando...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        Generar Imagen
                        <Sparkles className="h-5 w-5" />
                      </span>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card className="border-primary/10 shadow-lg">
                <CardHeader>
                  <CardTitle className="font-headline text-lg">Imagen (Opcional)</CardTitle>
                  <CardDescription>Sube o toma una foto para usarla como base.</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-4">
                  <div className="aspect-square w-full max-w-sm mx-auto">
                    <div className="relative h-full w-full rounded-xl border-2 border-dashed flex items-center justify-center bg-muted/20 border-primary/20 overflow-hidden">
                      <AnimatePresence mode="wait">
                        {imagePreview ? (
                          <motion.div
                            key="preview"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="relative h-full w-full"
                          >
                            <Image src={imagePreview} alt="Vista previa" fill className="rounded-md object-contain p-2" />
                            <Button 
                              type="button" 
                              variant="destructive" 
                              size="icon" 
                              className="absolute top-2 right-2 h-8 w-8 z-10 rounded-full shadow-lg" 
                              onClick={clearImage}
                            >
                              <X className="h-5 w-5"/>
                            </Button>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="upload"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-6 gap-4 w-full"
                          >
                            <Button type="button" asChild variant="outline" className="group w-full h-14 rounded-2xl hover:bg-primary/5 justify-start px-4 gap-3">
                              <label htmlFor="file-input-1" className="cursor-pointer flex items-center w-full">
                                <Icon3D icon={Upload} variant="blue" size="sm" />
                                <span className="font-semibold">Subir Imagen</span>
                              </label>
                            </Button>
                            <input id="file-input-1" type="file" accept="image/*" onChange={handleFileChange} ref={fileInputRef1} className="hidden" />
                            <div className="flex items-center gap-2 w-full">
                              <div className="h-px bg-border flex-grow" />
                              <span className="text-xs uppercase font-bold text-muted-foreground/50">o</span>
                              <div className="h-px bg-border flex-grow" />
                            </div>
                            <Button type="button" variant="outline" className="group w-full h-14 rounded-2xl hover:bg-primary/5 justify-start px-4 gap-3" onClick={openCamera}>
                              <Icon3D icon={Camera} variant="pink" size="sm" />
                              <span className="font-semibold">Tomar Foto</span>
                            </Button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <div className="md:col-span-1 space-y-4">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
              className="sticky top-4"
            >
              <Card className="border-primary/20 shadow-xl overflow-hidden">
                <CardHeader className="bg-muted/30 border-b">
                  <CardTitle className="font-headline text-center text-xl">Resultado</CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="aspect-square w-full relative">
                    <AnimatePresence mode="wait">
                      {loading ? (
                        <motion.div
                          key="loading"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="h-full w-full"
                        >
                          <Skeleton className="h-full w-full rounded-xl" />
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                            <Sparkles className="h-12 w-12 text-primary animate-pulse" />
                            <p className="text-sm font-medium text-muted-foreground animate-pulse">Transformando tu imagen...</p>
                          </div>
                        </motion.div>
                      ) : error ? (
                        <motion.div
                          key="error"
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="flex flex-col items-center justify-center h-full text-center p-4"
                        >
                          <Alert variant="destructive" className="shadow-lg border-2">
                            <AlertTriangle className="h-5 w-5" />
                            <AlertTitle className="font-bold">Error de Generación</AlertTitle>
                            <AlertDescription className="text-base">
                              {error}
                            </AlertDescription>
                          </Alert>
                        </motion.div>
                      ) : displayImage ? (
                        <motion.div
                          key="result"
                          initial={{ opacity: 0, scale: 1.05 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="relative h-full w-full group"
                        >
                          <Image 
                            src={displayImage} 
                            alt="Imagen generada" 
                            fill 
                            className="rounded-xl object-contain transition-transform duration-500 group-hover:scale-[1.02]" 
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-xl">
                            <Button 
                              variant="secondary" 
                              size="lg" 
                              className="rounded-full h-14 w-14 shadow-2xl"
                              onClick={handleDownload}
                            >
                              <Download className="h-7 w-7" />
                            </Button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="empty"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex flex-col items-center justify-center h-full text-center text-muted-foreground border-2 border-dashed rounded-xl p-8 bg-muted/10"
                        >
                          <Icon3D icon={Sparkles} variant="pink" size="lg" className="mb-4 opacity-70" />
                          <p className="text-lg font-medium opacity-70">La imagen generada aparecerá aquí.</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </CardContent>
                {result?.modifiedImageDataUri && !error && (
                  <CardFooter className="pt-4 pb-5 px-5 border-t bg-muted/10">
                    <ShareButtons
                      textToCopy={form.getValues('prompt')}
                      imageUrl={result.modifiedImageDataUri}
                      shareTitle="Imagen creada en Chapín Sin Filtro"
                    />
                  </CardFooter>
                )}
              </Card>
            </motion.div>
          </div>
        </form>
      </Form>
      
      <Dialog open={isCameraOpen} onOpenChange={(open) => !open && closeCamera()}>
        <DialogContent className="max-w-2xl p-4">
          <DialogHeader>
            <DialogTitle>Tomar Foto</DialogTitle>
            <DialogDescription>Apunta con la cámara y captura la imagen.</DialogDescription>
          </DialogHeader>
          <div className="relative bg-black rounded-md overflow-hidden">
            <video ref={videoRef} className="w-full aspect-video" autoPlay muted playsInline />
            <canvas ref={canvasRef} className="hidden" />
          </div>
          <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2 pt-4">
            <div className="flex gap-2">
              {hasMultipleCameras && (
                <Button type="button" variant="outline" onClick={switchCamera}>
                  <SwitchCamera className="mr-2 h-4 w-4" />
                  Cambiar Cámara
                </Button>
              )}
               {isFlashAvailable && (
                <Button type="button" variant="outline" onClick={toggleFlash}>
                  <Zap className="mr-2 h-4 w-4" />
                  {isFlashOn ? 'Apagar Flash' : 'Encender Flash'}
                </Button>
              )}
            </div>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="ghost" onClick={closeCamera}>Cancelar</Button>
              <Button type="button" onClick={captureImage}>
                <Camera className="mr-2 h-4 w-4" />
                Capturar
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

    